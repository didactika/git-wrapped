import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  CodedError,
  ConfigError,
  DEFAULT_REMINDERS,
  LANG_CODE,
  PLATFORM_LIST,
  credentialEnvNames,
  dayOf,
  daysUntil,
  dueReminder,
  messageLang,
  parseConfig,
  redact,
  secretsFromEnv,
} from '@git-wrapped/core';
import { buildDemo, buildFromConfig, collectDataset, saveDataset } from './pipeline';
import { parseRebuild } from './archive';
import { restoreArchive } from './archive/branch';
import { exampleConfig, formatCatalog } from './commands/sources';
import { exportFromConfig } from './commands/export';
import { notifyFromConfig } from './commands/notify';
import { openedValues, secretValues, writeKeyPair } from './access/credentials';
import { exportStore, importStore, pullStore, readEffective } from './settings-store';

const HELP = `git-wrapped: your year in git, as a Wrapped.

Usage:
  git-wrapped init [--dir .] [--platform github]    creates an example config/wrapped.yml for a platform
  git-wrapped sources list [--json]                 supported platforms: fields, token variable, permissions and data they give
  git-wrapped collect --config <yml> [--cache f]   collects the data and stores them in a cache
  git-wrapped build --config <yml> --out <dir>     computes, encrypts if asked and writes the site
        [--cache f] [--from-cache] [--keys-out f] [--web dir]
        [--csp-connect https://host,...] [--csp-style-inline]
        [--modules ./path,package] [--require-master-key] [--status-file f]
        [--rebuild-years all|2024,2025] [--force] [--forget <person>]   the archive of closed years (“archive”)
  git-wrapped archive-restore --config <yml>        brings the archive from the branch of the repository (GitHub Actions)
  git-wrapped demo --out <dir> [--domain d] [--modules ./path]   site with synthetic data
  git-wrapped reminders --config <yml> [--remind 30d,14d,7d,3d,2d,1d] [--today YYYY-MM-DD]
  git-wrapped notify --config <yml> [--dry-run]   posts, once, that a year is open (off unless the configuration turns it on)
  git-wrapped i18n new <code> [--dir packages/web/src/locales]
  git-wrapped export --to neo4j|mongodb|mysql|postgresql [--config <yml>]   copies the data to a database of your own (optional)
        [--cache f] [--from-cache] [--dry-run]
  git-wrapped settings export --config <yml> --dir <dir>    writes the first settings of an instance from its configuration
  git-wrapped settings import --config <yml> --from <dir>   writes the saved settings back into the configuration
  git-wrapped settings pull --dir <dir> [--config <yml>]    brings the settings of the database of SETTINGS_DATABASE_URL into the
        folder a build reads; with --config, writes the first ones there if it holds none
  git-wrapped credentials keys --dir <dir>   creates the pair of keys that lets the administration save credentials, sealed

--lang es|en chooses the language of the warnings and errors about the configuration (by default, that of LANG and otherwise English).

Platforms: ${PLATFORM_LIST.map((p) => p.id).join(', ')}.
Tokens are read from environment variables (by default GITHUB_TOKEN, GITLAB_TOKEN, etc.; see "sources list") or from the file
named by NAME_FILE, which takes precedence.`;

function parseArgs(argv: string[]): { cmd: string; pos: string[]; flags: Record<string, string | true> } {
  const [cmd = 'help', ...rest] = argv;
  const pos: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i] as string;
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = rest[i + 1];
      if (next === undefined || next.startsWith('--')) flags[k] = true;
      else {
        flags[k] = next;
        i++;
      }
    } else pos.push(a);
  }
  return { cmd, pos, flags };
}

/** List separated by commas or line breaks. */
const names = (v: string | true | undefined): string[] =>
  typeof v === 'string'
    ? v
        .split(/[,\n]/)
        .map((x) => x.trim())
        .filter(Boolean)
    : [];
const str = (v: string | true | undefined, d?: string): string | undefined => (typeof v === 'string' ? v : d);

/** Names of the credential variables the configuration declares: their values never appear in a message. */
let credentialNames: string[] = [];
let hidden: string[] = [];
const secrets = (): string[] => [...secretsFromEnv(process.env, credentialNames), ...hidden, ...openedValues()];
/** Reads the configuration only to know which variables hold credentials; if it cannot be read, whoever uses it reports the error. */
function learnCredentials(path: string): void {
  try {
    const cfg = parseConfig(readFileSync(path, 'utf8'));
    credentialNames = credentialEnvNames([...cfg.sources, ...(cfg.analytics ? [cfg.analytics] : [])]);
    // Values arriving in a file cannot appear in a message either, nor the password of an address.
    hidden = secretValues(cfg, process.env);
  } catch {
    credentialNames = [];
  }
}

/** Language of the validation messages: --lang, otherwise that of LANG and otherwise English. */
let lang = messageLang(process.env.LANG);

async function main(): Promise<void> {
  const { cmd, pos, flags } = parseArgs(process.argv.slice(2));
  if (typeof flags.lang === 'string') lang = messageLang(flags.lang);
  const log = (m: string) => console.log(redact(m, secrets()));
  if (cmd === 'collect' || cmd === 'build' || cmd === 'export')
    learnCredentials(str(flags.config, 'config/wrapped.yml') as string);
  switch (cmd) {
    case 'init': {
      const dir = resolve(str(flags.dir, '.') as string, 'config');
      const platform = str(flags.platform, 'github') as string;
      const text = exampleConfig(platform);
      mkdirSync(dir, { recursive: true });
      const f = join(dir, 'wrapped.yml');
      if (existsSync(f)) {
        log(`${f} already exists; it is not overwritten.`);
        return;
      }
      writeFileSync(f, text);
      log(`created ${f} (platform: ${platform})`);
      return;
    }
    case 'sources': {
      if (pos[0] !== 'list') {
        log('Usage: git-wrapped sources list [--json]');
        process.exitCode = 1;
        return;
      }
      log(flags.json === true ? JSON.stringify(PLATFORM_LIST, null, 2) : formatCatalog());
      return;
    }
    case 'collect': {
      const cfg = parseConfig(readFileSync(str(flags.config, 'config/wrapped.yml') as string, 'utf8'));
      const d = await collectDataset(cfg, process.env, log);
      const cache = str(flags.cache, '.wrapped/dataset.json') as string;
      saveDataset(cache, d);
      log(`cache written to ${cache}: ${d.events.size} accounts`);
      return;
    }
    case 'build': {
      await buildFromConfig(str(flags.config, 'config/wrapped.yml') as string, {
        out: str(flags.out, 'dist') as string,
        webDir: str(flags.web),
        cache: str(flags.cache, '.wrapped/dataset.json'),
        fromCache: flags['from-cache'] === true,
        keysOut: str(flags['keys-out']),
        log,
        lang,
        modules: names(flags.modules),
        requireMasterKey: flags['require-master-key'] === true,
        statusFile: str(flags['status-file']),
        rebuild: typeof flags['rebuild-years'] === 'string' ? parseRebuild(flags['rebuild-years']) : undefined,
        force: flags.force === true,
        forget: str(flags.forget),
        csp: {
          connect: (str(flags['csp-connect']) ?? '')
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
          styleInline: flags['csp-style-inline'] === true,
        },
      });
      return;
    }
    case 'archive-restore': {
      restoreArchive(str(flags.config, 'config/wrapped.yml') as string, process.env, log);
      return;
    }
    case 'demo': {
      await buildDemo({
        out: str(flags.out, 'dist') as string,
        webDir: str(flags.web),
        domain: str(flags.domain),
        modules: names(flags.modules),
        log,
      });
      return;
    }
    case 'reminders': {
      const cfg = readEffective(str(flags.config, 'config/wrapped.yml') as string).config;
      const publishOn = cfg.publish_on;
      if (!publishOn) {
        log('left=\ndue=\nnone=true');
        return;
      }
      // Today is the day in the zone of the instance, the one its opening day is written in.
      const day = str(flags.today) ?? dayOf(new Date().toISOString(), cfg.timezone);
      const today = new Date(`${day}T00:00:00Z`);
      const left = daysUntil(publishOn, today);
      const list = (str(flags.remind) ?? DEFAULT_REMINDERS.join(','))
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      const due = dueReminder(list, left);
      log(`left=${left}\ndue=${due ?? ''}\nnone=${due ? 'false' : 'true'}\npublish_on=${publishOn}`);
      return;
    }
    case 'notify': {
      await notifyFromConfig(str(flags.config, 'config/wrapped.yml') as string, {
        dryRun: flags['dry-run'] === true,
        log,
      });
      return;
    }
    case 'i18n': {
      if (pos[0] !== 'new' || !pos[1]) {
        log('Usage: git-wrapped i18n new <code>');
        process.exitCode = 1;
        return;
      }
      if (!LANG_CODE.test(pos[1])) {
        log(`“${pos[1]}” is not a valid language code (for example es, pt-BR).`);
        process.exitCode = 1;
        return;
      }
      const dir = resolve(str(flags.dir, 'packages/web/src/locales') as string);
      const src = join(dir, 'en.json');
      const dst = join(dir, `${pos[1]}.json`);
      if (!existsSync(src)) {
        log(`${src} is not found`);
        process.exitCode = 1;
        return;
      }
      if (existsSync(dst)) {
        log(`${dst} already exists.`);
        return;
      }
      mkdirSync(dirname(dst), { recursive: true });
      copyFileSync(src, dst);
      log(`created ${dst}. Translate the values and add "${pos[1]}" to "languages" in your configuration.`);
      return;
    }
    case 'export': {
      await exportFromConfig(str(flags.config, 'config/wrapped.yml') as string, {
        to: str(flags.to),
        cache: str(flags.cache, '.wrapped/dataset.json') as string,
        fromCache: flags['from-cache'] === true,
        dryRun: flags['dry-run'] === true,
        log,
      });
      return;
    }
    case 'credentials': {
      if (pos[0] !== 'keys' || typeof flags.dir !== 'string') {
        log('Usage: git-wrapped credentials keys --dir <dir>');
        process.exitCode = 1;
        return;
      }
      await writeKeyPair(resolve(flags.dir), log);
      return;
    }
    case 'settings': {
      if (pos[0] === 'pull' && typeof flags.dir === 'string') {
        await pullStore(flags.dir, { log, config: str(flags.config) });
        return;
      }
      const config = str(flags.config, 'config/wrapped.yml') as string;
      const dir = str(pos[0] === 'export' ? flags.dir : flags.from);
      if ((pos[0] !== 'export' && pos[0] !== 'import') || !dir) {
        log(
          'Usage: git-wrapped settings export --config <yml> --dir <dir> | import --config <yml> --from <dir> | pull --dir <dir> [--config <yml>]',
        );
        process.exitCode = 1;
        return;
      }
      (pos[0] === 'export' ? exportStore : importStore)(config, dir, log);
      return;
    }
    default:
      log(HELP);
  }
}

/** Error messages never carry tokens: the secret values of the environment and the usual formats are replaced. */
main().catch((e: unknown) => {
  const text =
    e instanceof ConfigError || e instanceof CodedError ? e.text(lang) : e instanceof Error ? e.message : String(e);
  console.error(redact(text, secrets()));
  process.exit(1);
});
