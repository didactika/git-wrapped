import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { CodedError, ConfigError, DEFAULT_REMINDERS, LANG_CODE, PLATFORM_LIST, credentialEnvNames, daysUntil, dueReminder, messageLang, parseConfig, redact, secretsFromEnv } from '@git-wrapped/core';
import { buildDemo, buildFromConfig, collectDataset, saveDataset } from './pipeline';
import { exampleConfig, formatCatalog } from './sources';
import { exportFromConfig } from './export';
import { secretValues } from './credentials';

const HELP = `git-wrapped: tu año en git, como un Wrapped.

Uso:
  git-wrapped init [--dir .] [--platform github]    crea config/wrapped.yml de ejemplo para una plataforma
  git-wrapped sources list [--json]                 plataformas admitidas: campos, variable del token, permisos y datos que aportan
  git-wrapped collect --config <yml> [--cache f]   recoge los datos y los guarda en una caché
  git-wrapped build --config <yml> --out <dir>     calcula, cifra si se pide y escribe el sitio
        [--cache f] [--from-cache] [--keys-out f] [--web dir]
        [--csp-connect https://host,...] [--csp-style-inline]
        [--modules ./ruta,paquete] [--require-master-key] [--status-file f]
  git-wrapped demo --out <dir> [--domain d] [--modules ./ruta]   sitio con datos sintéticos
  git-wrapped reminders --config <yml> [--remind 30d,14d,7d,3d,2d,1d] [--today YYYY-MM-DD]
  git-wrapped i18n new <código> [--dir packages/web/src/locales]
  git-wrapped export --to neo4j|mongodb|mysql|postgresql [--config <yml>]   copia los datos a una base de datos propia (opcional)
        [--cache f] [--from-cache] [--dry-run]

--lang es|en elige el idioma de los avisos y errores sobre la configuración (por defecto, el de LANG y, si no, inglés).

Plataformas: ${PLATFORM_LIST.map((p) => p.id).join(', ')}.
Los tokens se leen de variables de entorno (por defecto GITHUB_TOKEN, GITLAB_TOKEN, etc.; consulta «sources list») o del archivo
que señale NOMBRE_FILE, que tiene prioridad.`;

function parseArgs(argv: string[]): { cmd: string; pos: string[]; flags: Record<string, string | true> } {
  const [cmd = 'help', ...rest] = argv;
  const pos: string[] = []; const flags: Record<string, string | true> = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i] as string;
    if (a.startsWith('--')) {
      const k = a.slice(2); const next = rest[i + 1];
      if (next === undefined || next.startsWith('--')) flags[k] = true; else { flags[k] = next; i++; }
    } else pos.push(a);
  }
  return { cmd, pos, flags };
}

/** Lista separada por comas o saltos de línea. */
const names = (v: string | true | undefined): string[] => (typeof v === 'string' ? v.split(/[,\n]/).map((x) => x.trim()).filter(Boolean) : []);
const str = (v: string | true | undefined, d?: string): string | undefined => (typeof v === 'string' ? v : d);

/** Nombres de las variables con credenciales que declara la configuración: sus valores no salen nunca en un mensaje. */
let credentialNames: string[] = [];
let hidden: string[] = [];
const secrets = (): string[] => [...secretsFromEnv(process.env, credentialNames), ...hidden];
/** Lee la configuración solo para saber qué variables contienen credenciales; si no se puede leer, el error lo da quien la use. */
function learnCredentials(path: string): void {
  try {
    const cfg = parseConfig(readFileSync(path, 'utf8'));
    credentialNames = credentialEnvNames([...cfg.sources, ...(cfg.analytics ? [cfg.analytics] : [])]);
    // Los valores que llegan por archivo tampoco pueden salir en un mensaje, ni la contraseña de una dirección.
    hidden = secretValues(cfg, process.env);
  } catch { credentialNames = []; }
}

/** Idioma de los mensajes de validación: --lang, si no el de LANG y si no el inglés. */
let lang = messageLang(process.env.LANG);

async function main(): Promise<void> {
  const { cmd, pos, flags } = parseArgs(process.argv.slice(2));
  if (typeof flags.lang === 'string') lang = messageLang(flags.lang);
  const log = (m: string) => console.log(redact(m, secrets()));
  if (cmd === 'collect' || cmd === 'build' || cmd === 'export') learnCredentials(str(flags.config, 'config/wrapped.yml') as string);
  switch (cmd) {
    case 'init': {
      const dir = resolve(str(flags.dir, '.') as string, 'config');
      const platform = str(flags.platform, 'github') as string;
      const text = exampleConfig(platform);
      mkdirSync(dir, { recursive: true });
      const f = join(dir, 'wrapped.yml');
      if (existsSync(f)) { log(`${f} ya existe; no lo sobrescribo.`); return; }
      writeFileSync(f, text);
      log(`creado ${f} (plataforma: ${platform})`);
      return;
    }
    case 'sources': {
      if (pos[0] !== 'list') { log('Uso: git-wrapped sources list [--json]'); process.exitCode = 1; return; }
      log(flags.json === true ? JSON.stringify(PLATFORM_LIST, null, 2) : formatCatalog());
      return;
    }
    case 'collect': {
      const cfg = parseConfig(readFileSync(str(flags.config, 'config/wrapped.yml') as string, 'utf8'));
      const d = await collectDataset(cfg, process.env, log);
      const cache = str(flags.cache, '.wrapped/dataset.json') as string;
      saveDataset(cache, d);
      log(`caché escrita en ${cache}: ${d.events.size} cuentas`);
      return;
    }
    case 'build': {
      await buildFromConfig(str(flags.config, 'config/wrapped.yml') as string, {
        out: str(flags.out, 'dist') as string, webDir: str(flags.web), cache: str(flags.cache, '.wrapped/dataset.json'),
        fromCache: flags['from-cache'] === true, keysOut: str(flags['keys-out']), log, lang, modules: names(flags.modules),
        requireMasterKey: flags['require-master-key'] === true, statusFile: str(flags['status-file']),
        csp: { connect: (str(flags['csp-connect']) ?? '').split(',').map((x) => x.trim()).filter(Boolean), styleInline: flags['csp-style-inline'] === true },
      });
      return;
    }
    case 'demo': {
      await buildDemo({ out: str(flags.out, 'dist') as string, webDir: str(flags.web), domain: str(flags.domain), modules: names(flags.modules), log });
      return;
    }
    case 'reminders': {
      const cfg = parseConfig(readFileSync(str(flags.config, 'config/wrapped.yml') as string, 'utf8'));
      const publishOn = cfg.publish_on;
      if (!publishOn) { log('left=\ndue=\nnone=true'); return; }
      const today = flags.today ? new Date(`${flags.today}T00:00:00Z`) : new Date();
      const left = daysUntil(publishOn, today);
      const list = (str(flags.remind) ?? DEFAULT_REMINDERS.join(',')).split(',').map((x) => x.trim()).filter(Boolean);
      const due = dueReminder(list, left);
      log(`left=${left}\ndue=${due ?? ''}\nnone=${due ? 'false' : 'true'}\npublish_on=${publishOn}`);
      return;
    }
    case 'i18n': {
      if (pos[0] !== 'new' || !pos[1]) { log('Uso: git-wrapped i18n new <código>'); process.exitCode = 1; return; }
      if (!LANG_CODE.test(pos[1])) { log(`«${pos[1]}» no es un código de idioma válido (por ejemplo es, pt-BR).`); process.exitCode = 1; return; }
      const dir = resolve(str(flags.dir, 'packages/web/src/locales') as string);
      const src = join(dir, 'en.json'); const dst = join(dir, `${pos[1]}.json`);
      if (!existsSync(src)) { log(`No encuentro ${src}`); process.exitCode = 1; return; }
      if (existsSync(dst)) { log(`${dst} ya existe.`); return; }
      mkdirSync(dirname(dst), { recursive: true });
      copyFileSync(src, dst);
      log(`creado ${dst}. Traduce los valores y añade "${pos[1]}" a "languages" en tu configuración.`);
      return;
    }
    case 'export': {
      await exportFromConfig(str(flags.config, 'config/wrapped.yml') as string, {
        to: str(flags.to), cache: str(flags.cache, '.wrapped/dataset.json') as string, fromCache: flags['from-cache'] === true, dryRun: flags['dry-run'] === true, log,
      });
      return;
    }
    default:
      log(HELP);
  }
}

/** Los mensajes de error nunca llevan tokens: se sustituyen los valores secretos del entorno y los formatos habituales. */
main().catch((e: unknown) => {
  const text = e instanceof ConfigError || e instanceof CodedError ? e.text(lang) : e instanceof Error ? e.message : String(e);
  console.error(redact(text, secrets()));
  process.exit(1);
});
