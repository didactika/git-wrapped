import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  credentialEnvNames,
  designsFor,
  eventsUntil,
  nextYear,
  resolvePeriod,
  secretsFromEnv,
} from '@git-wrapped/core';
import { identifiable, publicAuth } from '../../access/auth';
import { identify } from '../../access/identity';
import { appTokens } from '../../access/app-token';
import { assertNoSecrets, isInside } from '../../site/harden';
import { catalogueOf, designSeed, recordDesigns } from '../designs';
import type { WriteOptions } from '../pipeline.types';
import { MAX_LIMIT_WAIT_SECONDS, waitNotice } from '../collect';
import { shownYears } from '../periods';
import { keepYears, activeYears } from '../bundles';
import { masterKey, writeKeyFiles } from './keys';
import { writePeople } from './people-files';
import { writePublicConfig } from './public-config';
import { writeAdminFiles } from './admin-files';
import { writeApp } from './app-shell';
import type { SiteContext } from './write-site.types';

export async function writeSite(o: WriteOptions): Promise<{ people: number; files: string[] }> {
  const { cfg, out, now, log } = o;
  // What is dated after this build is not counted.
  let future = 0;
  const assembled = o.assembled.map((a) => {
    const r = eventsUntil(a.events, now);
    future += r.ignored;
    return r.ignored ? { ...a, events: r.events } : a;
  });
  if (future) log(`warning: ${future} records dated after this build are not counted`);
  const files: string[] = [];
  const data = join(out, 'data');
  // Nothing of an earlier build stays behind: a year hidden since then would still be published.
  for (const old of ['people', 'admin', 'index.json', 'summary.json'])
    rmSync(join(data, old), { recursive: true, force: true });
  mkdirSync(join(data, 'people'), { recursive: true });
  const shown = shownYears(cfg, now);
  const rule = cfg.years
    ? { open: cfg.years.open, automaticFrom: cfg.years.automatic_from, closed: cfg.years.closed }
    : undefined;
  const next = rule
    ? nextYear(rule, { now, timezone: cfg.timezone, publishOn: cfg.publish_on, rollover: cfg.period.rollover })
    : null;
  if (!rule && !cfg.demo && cfg.period.mode === 'calendar-year' && cfg.history === 'all') {
    log(
      `warning: there is no “years” key: every year is published. To choose them, add “years: { open: [], automatic_from: ${now.getUTCFullYear() + 1} }” and enable the earlier ones when you want`,
    );
  }
  const demoMode = cfg.demo;
  const master = cfg.encrypt ? masterKey(o.env.WRAPPED_MASTER_KEY, cfg.personal_links, log) : '';
  // Without personal links, keys and file names come from another domain: a link handed out before names a file that is no
  // longer published, with a key that opens nothing of this build. Turning the links on again brings the earlier ones back.
  const domain = cfg.personal_links ? '' : 'signin:';
  const synced = o.archive ? await keepYears(assembled, o, shown) : undefined;
  const everybody = synced?.people ?? assembled;
  if (o.keysOut && isInside(o.keysOut, out))
    throw new Error(
      `The keys file (${o.keysOut}) is inside the site (${out}) and would be published. Write it outside the output folder.`,
    );
  // Who each account is matters where someone signs in: in the file of the key service or in the data of an open site.
  const providers = publicAuth(cfg).providers ?? [];
  const known = cfg.people.flatMap((x) => x.accounts);
  const needsIdentity = cfg.encrypt ? !!o.keysOut : !demoMode && providers.length > 0;
  const tokens = o.tokens ?? appTokens(o.env, { fetch: o.fetch, log });
  // Without a key service nobody reads the accounts file: not worth waiting for a rate limit, which may take an hour.
  const unused = cfg.encrypt && !cfg.auth.key_proxy;
  const who = needsIdentity
    ? await identify(
        identifiable(
          o.assembled.filter((a) => a.person.id !== 'demo').flatMap((a) => a.person.accounts),
          cfg.admins,
          { known, providers },
        ),
        cfg,
        {
          env: o.env,
          log,
          fetch: o.fetch,
          tokens,
          seen: o.ids,
          lang: o.lang,
          // With a key service, an accounts file missing people would leave them without access.
          strict: cfg.encrypt && !unused,
          unused,
          wait: (source) =>
            unused
              ? { maxWaitSeconds: 5 }
              : { maxWaitSeconds: MAX_LIMIT_WAIT_SECONDS, onWait: waitNotice(source, cfg.timezone, log) },
        },
      )
    : undefined;
  const yearPeople = activeYears(everybody, cfg, now, synced?.kept);
  // The design of every year with something in it, decided now. The published file names those of the published years and of
  // the running one; the administration gets all of them.
  const period = resolvePeriod(cfg.period, now, cfg.timezone);
  const web = o.webDir ?? resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'web');
  const running = Number(period.label.match(/\d{4}(?!.*\d{4})/)?.[0] ?? now.getUTCFullYear());
  const designs = designsFor([...yearPeople.map((y) => y.year), running], {
    catalogue: catalogueOf(web),
    seed: designSeed(cfg, o.env),
    configured: cfg.years?.designs,
    recorded: o.archive?.data.designs,
  });
  const published = Object.fromEntries(
    Object.entries(designs).filter(([y]) => !shown || shown(Number(y)) || Number(y) === running),
  );
  const ctx: SiteContext = {
    o,
    data,
    files,
    shown,
    master,
    domain,
    synced,
    everybody,
    providers,
    known,
    tokens,
    who,
    designs,
  };
  const people = await writePeople(ctx, next);
  const { keys, index } = people;
  await writePublicConfig(ctx, people, { period, rule, published });
  const { worker, adminOnly, dataKey } = await writeAdminFiles(ctx, people, yearPeople);
  writeApp(o, web);
  if (worker && o.keysOut) writeKeyFiles(o.keysOut, worker, people, adminOnly, log);
  const secrets = [
    ...secretsFromEnv(o.env, [...credentialEnvNames(cfg.sources), 'WRAPPED_MASTER_KEY_PREVIOUS']),
    master,
    ...Object.values(keys).map((k) => k.key),
    ...Object.values(adminOnly).map((a) => a.key),
    dataKey,
    ...(o.secrets ?? []),
    ...tokens.minted,
  ];
  assertNoSecrets(out, secrets);
  // Only a build that got this far changes the archive.
  if (synced) {
    recordDesigns(o.archive!.data, o.archive!.publicOnly ? published : designs);
    await synced.save();
    if (existsSync(o.archive!.data.dir)) assertNoSecrets(o.archive!.data.dir, secrets);
  }
  log(`site written to ${out}: ${index.length} people`);
  return { people: index.length, files };
}
