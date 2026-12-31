import { existsSync } from 'node:fs';
import { isInside } from '../site/harden';
import { readEffective } from '../settings-store';
import { dirname, resolve } from 'node:path';
import { renderMessage, parseAccountKey, DEFAULT_PACK, maskEmails, type Person } from '@git-wrapped/core';
import { openArchive } from '../archive';
import { rewriteAdminReports } from '../site/admin-area';
import { loadModules, modulePack } from '../modules';
import { appTokens } from '../access/app-token';
import { credentialReport, openStored, readCredentials, sourceStatuses, writeStatusFile } from '../access/credentials';
import { accountKey, assemblePeople } from '@git-wrapped/collect/node';
import type { BuildOptions } from './pipeline.types';
import { collectDataset } from './collect';
import { loadDataset, saveDataset, reportDataset, reportBots } from './dataset';
import { loadPack, unknownMetrics, missingImages } from './rules';
import { allModuleRefs, attachModuleData } from './module-data';
import { accountLabels } from './people';
import { onlyPublic } from './write/public-config';
import { writeSite } from './write/write-site';
import { showcaseAssembled, demoAssembled } from './demo';

export async function buildFromConfig(cfgPath: string, o: BuildOptions): Promise<void> {
  const log = o.log ?? console.log;
  const given = o.env ?? process.env;
  const now = o.now ?? new Date();
  const cwd = o.cwd ?? process.cwd();
  const parsed = readEffective(cfgPath);
  const cfg = parsed.config;
  const lang = o.lang ?? 'en';
  parsed.notes.forEach((n) => log(`${lang === 'es' ? 'aviso' : 'warning'}: ${renderMessage(n.code, n.params, lang)}`));
  if (parsed.overridden.length)
    log(`saved settings used instead of what the configuration says: ${parsed.overridden.join(', ')}`);
  const read = readCredentials(cfg, given);
  const saved = await openStored(cfg, read.env, parsed.sealed);
  const { env } = saved;
  const failed = [...read.failed, ...saved.failed];
  saved.unused.forEach((e) => log(`${lang === 'es' ? 'aviso' : 'warning'}: ${e.text(lang)}`));
  const statuses = sourceStatuses(cfg, env, saved.stored);
  const reportFailure = async () => {
    if (
      !o.statusFile ||
      !statuses.some((s) => s.credentials.some((c) => c.state === 'missing' || c.state === 'rejected'))
    )
      return;
    const report = credentialReport(statuses, now);
    try {
      if (!cfg.encrypt) writeStatusFile(o.statusFile, report);
      // Without the master key nothing is left in an encrypted site.
      else if (env.WRAPPED_MASTER_KEY && o.keysOut) await rewriteAdminReports(dirname(o.statusFile), o.keysOut, report);
    } catch {
      // The error that matters is that of the build.
      log('warning: the state of the credentials could not be left in the published site');
    }
  };
  if (failed[0]) {
    await reportFailure();
    throw failed[0];
  }
  // Before collecting anything: an automatic publication with a random key would change every link on each build.
  if (o.requireMasterKey && cfg.encrypt && !env.WRAPPED_MASTER_KEY)
    throw new Error(
      "The instance is encrypted (“encrypt: true”) and WRAPPED_MASTER_KEY is missing (or the file of WRAPPED_MASTER_KEY_FILE is empty): nothing is built or published. Create the key once with “node -p \"require('crypto').randomBytes(32).toString('base64url')\"” and store it as a secret.",
    );
  if (o.cache && isInside(o.cache, o.out))
    throw new Error(
      `The cache (${o.cache}) is inside the site (${o.out}) and would be published. Use another path with --cache.`,
    );
  const baseDir = dirname(resolve(cfgPath));
  if (!cfg.archive && (o.rebuild || o.forget))
    throw new Error('“--rebuild-years” and “--forget” need the “archive” key in the configuration.');
  const keeps = cfg.demo ? undefined : cfg.archive;
  const archiveDir = keeps && resolve(baseDir, keeps.dir);
  if (archiveDir && (isInside(archiveDir, o.out) || isInside(o.out, archiveDir)))
    throw new Error(`The archive (${archiveDir}) and the site (${o.out}) must be in separate folders.`);
  if (archiveDir && cfg.encrypt && !env.WRAPPED_MASTER_KEY)
    throw new Error(
      'An encrypted instance needs WRAPPED_MASTER_KEY to keep an archive: with a random key it could not be read again.',
    );
  // In a repository everyone can read, a plain archive holds only what the site already publishes of public data.
  const publicOnly =
    !!archiveDir && !cfg.encrypt && env.GITHUB_ACTIONS === 'true' && env.GW_REPOSITORY_VISIBILITY !== 'private';
  if (publicOnly && !onlyPublic(cfg))
    throw new Error(
      'This repository can be read by others and the archive would be in plain text with data that is not only public. Turn on “encrypt: true”, run from a private repository, or remove “archive”.',
    );
  const archive = archiveDir
    ? await openArchive(archiveDir, {
        encrypt: cfg.encrypt,
        master: cfg.encrypt ? env.WRAPPED_MASTER_KEY! : '',
        previous: cfg.encrypt ? env.WRAPPED_MASTER_KEY_PREVIOUS : undefined,
        log,
      })
    : undefined;
  const mods = await loadModules(allModuleRefs(cfg, o.modules), { cwd, baseDir, log });
  const pack = loadPack(cfg, baseDir, modulePack(mods), parsed.rules);
  const unknown = unknownMetrics(pack ?? DEFAULT_PACK);
  const missing = missingImages(pack ?? DEFAULT_PACK);
  if (missing.length)
    log(
      `warning: the rules name ${missing.map((m) => `the image “${m}”`).join(', ')}, which “images” does not have: the icon or the figure is drawn instead.`,
    );
  if (unknown.length)
    log(
      `warning: the rules use ${unknown.map((m) => `the metric “${m}”`).join(', ')}, which does not exist: those conditions are not evaluated. If a module brings it, enable it in “modules”.`,
    );
  // One GitHub App access to collect and to identify accounts. Its tokens stay in “minted”, which cannot appear in the site.
  const minted = new Set<string>();
  const tokens = appTokens(env, { fetch: o.fetch, minted, log });
  const dataset =
    o.fromCache && o.cache && existsSync(o.cache)
      ? loadDataset(o.cache)
      : await collectDataset(cfg, env, log, now, { fetch: o.fetch, tokens, statuses }).catch(async (e: unknown) => {
          await reportFailure();
          throw e;
        });
  if (o.cache && !o.fromCache) saveDataset(o.cache, dataset);
  reportDataset(dataset, log);
  const people: Person[] = cfg.people;
  const bots: string[] = [];
  const assembled = assemblePeople(dataset.events, people, {
    mode: cfg.people_mode,
    exclude: cfg.exclude,
    names: dataset.names,
    onBot: (a) => bots.push(a),
  });
  reportBots(bots, log);
  const moduleData = attachModuleData(mods, cfg, { cwd, baseDir }, assembled, now, log);
  // Asked a second time, about every year, only where an administrator can preview a hidden one.
  const previewData =
    cfg.years && (archive || (cfg.encrypt && cfg.admins.length))
      ? attachModuleData(mods, cfg, { cwd, baseDir }, assembled, now, () => {}, true)
      : undefined;
  // So that the administrator knows which account_id to put in “login”: the Bitbucket accounts no configured person has.
  const listed = new Set(people.flatMap((p) => p.accounts.map((a) => accountKey(a.platform, a.login, a.host))));
  for (const [k, n] of dataset.names) {
    if (parseAccountKey(k).platform === 'bitbucket' && !listed.has(k))
      log(`Bitbucket account without a configured person: “${maskEmails(n)}”, login: ${parseAccountKey(k).login}`);
  }
  // A demonstration that reads nothing is built with the invented team.
  const showcase = cfg.demo && !cfg.sources.length;
  if (showcase) assembled.splice(0, assembled.length, ...showcaseAssembled(now));
  else if (cfg.demo_user) assembled.unshift(demoAssembled(now));
  await writeSite({
    texts: { config: parsed.text, rules: parsed.rules },
    cfg,
    assembled,
    out: o.out,
    webDir: o.webDir,
    now,
    env,
    keysOut: o.keysOut,
    demoId: showcase || cfg.demo_user ? 'demo' : undefined,
    pack,
    log,
    csp: o.csp,
    modules: mods,
    moduleData,
    previewData,
    labels: accountLabels(dataset.names),
    fetch: o.fetch,
    tokens,
    secrets: minted,
    ids: dataset.ids,
    lang,
    statuses,
    archive: archive && {
      data: archive,
      rebuild: o.rebuild,
      force: o.force,
      forget: o.forget,
      publicOnly,
      incomplete: (dataset.notices ?? []).some((n) => !n.harmless),
    },
  });
}
