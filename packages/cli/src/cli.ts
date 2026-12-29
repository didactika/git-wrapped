import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DEFAULT_REMINDERS, LANG_CODE, daysUntil, dueReminder, parseConfig, redact, secretsFromEnv } from '@git-wrapped/core';
import { buildDemo, buildFromConfig, collectDataset, saveDataset } from './pipeline';

const HELP = `git-wrapped: tu año en git, como un Wrapped.

Uso:
  git-wrapped init [--dir .]                       crea config/wrapped.yml de ejemplo
  git-wrapped collect --config <yml> [--cache f]   recoge los datos y los guarda en una caché
  git-wrapped build --config <yml> --out <dir>     calcula, cifra si se pide y escribe el sitio
        [--cache f] [--from-cache] [--keys-out f] [--web dir]
        [--csp-connect https://host,...] [--csp-style-inline]
        [--modules ./ruta,paquete]
  git-wrapped demo --out <dir> [--domain d] [--modules ./ruta]   sitio con datos sintéticos
  git-wrapped reminders --config <yml> [--remind 30d,14d,7d,3d,2d,1d] [--today YYYY-MM-DD]
  git-wrapped i18n new <código> [--dir packages/web/src/locales]

Los tokens se leen de variables de entorno (por defecto GITHUB_TOKEN y GITLAB_TOKEN).`;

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

const EXAMPLE = `# Configuración de git-wrapped. Documentación: https://docs.didactika.org
title: Mi equipo
languages: [es, en]
# Módulos que añaden datos, pantallas o reglas propias (rutas de este repositorio).
# modules: [./modules/mine]
timezone: Europe/Madrid
period:
  mode: calendar-year        # calendar-year | rolling-12-months | half-year | quarter | three-years | custom
  # mode: custom, start: "09-01", months: 12   (desde un día y mes elegidos)
publish_on: "12-01"          # día en que se genera el Wrapped (MM-DD)
visibility: public           # public: solo repositorios públicos. all: todo lo que el token pueda leer
people_mode: all-contributors
history: all
sources:
  - type: github
    org: mi-organizacion
    token_env: GITHUB_TOKEN
    repos: { include: ["*"], exclude: [], archived: false, forks: false }
people: []
exclude: []
`;

async function main(): Promise<void> {
  const { cmd, pos, flags } = parseArgs(process.argv.slice(2));
  const log = (m: string) => console.log(redact(m, secretsFromEnv(process.env)));
  switch (cmd) {
    case 'init': {
      const dir = resolve(str(flags.dir, '.') as string, 'config');
      mkdirSync(dir, { recursive: true });
      const f = join(dir, 'wrapped.yml');
      if (existsSync(f)) { log(`${f} ya existe; no lo sobrescribo.`); return; }
      writeFileSync(f, EXAMPLE);
      log(`creado ${f}`);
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
        fromCache: flags['from-cache'] === true, keysOut: str(flags['keys-out']), log, modules: names(flags.modules),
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
    default:
      log(HELP);
  }
}

/** Los mensajes de error nunca llevan tokens: se sustituyen los valores secretos del entorno y los formatos habituales. */
main().catch((e: unknown) => { console.error(redact(e instanceof Error ? e.message : String(e), secretsFromEnv(process.env))); process.exit(1); });
