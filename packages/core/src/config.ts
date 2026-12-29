import './zodcfg';
import { parse } from 'yaml';
import { z } from 'zod';
import { ACCOUNT_NAME, ENV_NAME, HOSTNAME, LANG_CODE, SAFE_ID, SAFE_ID_HELP, isSafeId } from './security';


/** Un módulo: «ruta-o-paquete» o `{ path, options }`. */
const moduleSpec = z.union([
  z.string().trim().min(1).max(300),
  z.object({ path: z.string().trim().min(1).max(300), options: z.record(z.string(), z.unknown()).default({}) }).strict(),
]);

const serverHost = z.string().regex(HOSTNAME, 'debe ser un nombre de servidor sin esquema ni ruta, por ejemplo gitlab.example.com');
const accountName = z.string().max(200).regex(ACCOUNT_NAME, 'solo puede tener letras, cifras, punto, guion y guion bajo');
const envName = z.string().regex(ENV_NAME, 'debe ser el nombre de una variable de entorno');
const account = z.object({ platform: z.enum(['git', 'github', 'gitlab']), host: serverHost.optional(), login: z.string().min(1).max(200) });
const person = z.object({
  id: z.string().regex(SAFE_ID, `identificador no válido: ${SAFE_ID_HELP}`).refine(isSafeId, 'no puede contener «..»'),
  name: z.string().min(1).max(200), accounts: z.array(account), aliases: z.array(z.string().max(200)).optional(), lang: z.string().regex(LANG_CODE).optional(),
});

const repoFilter = z.object({
  include: z.array(z.string()).default(['*']),
  exclude: z.array(z.string()).default([]),
  archived: z.boolean().default(false),
  forks: z.boolean().default(false),
}).prefault({});

const source = z.discriminatedUnion('type', [
  z.object({ type: z.literal('github'), org: accountName, token_env: envName.default('GITHUB_TOKEN'), repos: repoFilter }),
  z.object({ type: z.literal('gitlab'), host: serverHost.default('gitlab.com'), groups: z.array(accountName), token_env: envName.default('GITLAB_TOKEN'), repos: repoFilter }),
  z.object({ type: z.literal('git'), path: z.string(), name: z.string().optional() }),
]);

const httpsUrl = z.string().url('debe ser una URL completa, por ejemplo https://wrapped-auth.example.org').refine((u) => /^https?:\/\//i.test(u), 'debe empezar por http:// o https://');
/** Quita las barras finales sin expresiones regulares (evita retrocesos polinómicos). */
export function trimSlashes(s: string): string {
  let end = s.length;
  while (end > 0 && s[end - 1] === '/') end--;
  return s.slice(0, end);
}

const hostname = z.string().min(1).transform((h) => trimSlashes(h.trim().toLowerCase().replace(/^https?:\/\//, '')))
  .refine((h) => /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?(:\d{1,5})?$/.test(h), 'debe ser un nombre de servidor, por ejemplo gitlab.example.com');

/** Un proveedor de inicio de sesión. GitHub necesita el servicio de autenticación (`proxy`); GitLab usa PKCE, sin secreto ni servicio. */
const provider = z.object({
  type: z.enum(['github', 'gitlab'], { message: 'debe ser «github» o «gitlab»' }),
  /** Texto del botón. Por defecto, GitHub o la dirección de la instancia de GitLab. */
  label: z.string().trim().min(1).max(40).optional(),
  /** Solo GitLab (incluye instancias autoalojadas). Por defecto gitlab.com. */
  host: hostname.optional(),
  client_id: z.string().trim().min(1, 'no puede estar vacío'),
  /** Solo GitHub: dirección del servicio que intercambia el código por un token. */
  proxy: httpsUrl.optional(),
  /** Posición del botón: de menor a mayor. Por defecto, el orden de la lista. */
  order: z.number().int().optional(),
  /** Con `false` el proveedor se configura pero no se publica ni se ofrece. */
  visible: z.boolean().default(true),
}).strict().superRefine((p, ctx) => {
  if (p.type === 'github') {
    if (!p.proxy) ctx.addIssue({ code: 'custom', path: ['proxy'], message: 'es obligatorio con GitHub: dirección del servicio de autenticación' });
    if (p.host) ctx.addIssue({ code: 'custom', path: ['host'], message: 'GitHub no admite «host»; solo github.com' });
  } else if (p.proxy) {
    ctx.addIssue({ code: 'custom', path: ['proxy'], message: 'GitLab usa PKCE y no necesita «proxy»' });
  }
});

/** Inicio de sesión del navegador. Solo datos públicos: nunca secretos. */
export const AuthSchema = z.object({
  /** Proveedores de inicio de sesión, en el orden en que se ofrecen. */
  providers: z.array(provider).default([]),
  /** Forma abreviada de un proveedor GitHub (equivale a un elemento de `providers`). */
  github: z.object({ client_id: z.string().trim().min(1), proxy: httpsUrl }).strict().optional(),
  /** Forma abreviada de proveedores GitLab (equivale a elementos de `providers`). */
  gitlab: z.array(z.object({ host: hostname, client_id: z.string().trim().min(1) }).strict()).default([]),
  /** Servicio que entrega las claves personales, solo para instancias cifradas. */
  key_proxy: httpsUrl.optional(),
}).strict().superRefine((a, ctx) => {
  const seen = new Set<string>();
  resolveProviders(a as AuthInput).forEach((p) => {
    const k = `${p.type}:${p.host ?? ''}`;
    if (seen.has(k)) ctx.addIssue({ code: 'custom', path: ['providers'], message: `el proveedor ${p.type}${p.host ? ' ' + p.host : ''} está repetido` });
    seen.add(k);
  });
}).prefault({});

type AuthInput = {
  providers: z.infer<typeof provider>[]; github?: { client_id: string; proxy: string };
  gitlab: { host: string; client_id: string }[]; key_proxy?: string;
};

export interface ResolvedProvider {
  type: 'github' | 'gitlab'; label: string; host?: string; clientId: string; proxy?: string; order: number;
}

/** Proveedores visibles, con las formas abreviadas incluidas, ordenados y con valores por defecto. */
export function resolveProviders(a: AuthInput): ResolvedProvider[] {
  const all: z.infer<typeof provider>[] = [
    ...(a.github ? [{ type: 'github' as const, client_id: a.github.client_id, proxy: a.github.proxy, visible: true }] : []),
    ...a.gitlab.map((g) => ({ type: 'gitlab' as const, host: g.host, client_id: g.client_id, visible: true })),
    ...a.providers,
  ];
  return all
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.visible)
    .map(({ p, i }): ResolvedProvider => {
      const host = p.type === 'gitlab' ? (p.host ?? 'gitlab.com') : undefined;
      return {
        type: p.type, label: p.label ?? (p.type === 'github' ? 'GitHub' : (host as string)), ...(host ? { host } : {}),
        clientId: p.client_id, ...(p.proxy ? { proxy: trimSlashes(p.proxy) } : {}), order: p.order ?? i,
      };
    })
    .sort((x, y) => x.order - y.order);
}

export const ConfigSchema = z.object({
  auth: AuthSchema,
  /** Usuarios (login de GitHub o GitLab) con rol de administración. */
  admins: z.array(z.string().min(1)).default([]),
  title: z.string().max(200).default('Wrapped'),
  languages: z.array(z.string().regex(LANG_CODE, 'código de idioma no válido')).default(['es', 'en']),
  timezone: z.string().default('UTC'),
  period: z.object({
    mode: z.enum(['calendar-year', 'rolling-12-months', 'half-year', 'quarter', 'three-years', 'custom']).default('calendar-year'),
    year: z.number().int().optional(),
    start: z.string().regex(/^\d{2}-\d{2}$/).optional(),
    months: z.number().int().min(1).max(60).optional(),
    compare_previous: z.boolean().default(false),
  }).prefault({}),
  publish_on: z.string().regex(/^\d{2}-\d{2}$/).optional(),
  /** public: solo repositorios públicos. all: todo lo que el token pueda leer. */
  visibility: z.enum(['public', 'all']).default('public'),
  people_mode: z.enum(['all-contributors', 'list']).default('all-contributors'),
  /** all: todo el historial (varios años). period: solo el periodo elegido. */
  history: z.enum(['all', 'period']).default('all'),
  /** Dominio propio para GitHub Pages (genera el archivo CNAME). */
  domain: serverHost.optional(),
  sources: z.array(source).default([]),
  people: z.array(person).default([]),
  exclude: z.array(z.string()).default([]),
  /** Archivo YAML con insignias, arquetipos y modificadores propios. */
  rules: z.string().optional(),
  /** Módulos que amplían el motor: ruta de una carpeta o archivo del repositorio, o nombre de un paquete. Con opciones propias del módulo si hace falta. */
  modules: z.array(moduleSpec).max(16).default([]),
  encrypt: z.boolean().default(false),
  /** Todo el sitio es sintético (banner de demostración). */
  demo: z.boolean().default(false),
  /** Añade una persona ficticia («usuario demo») a una instancia con datos reales. */
  demo_user: z.boolean().default(false),
});

export type WrappedConfig = z.infer<typeof ConfigSchema>;

/** Resultado de leer la configuración: los valores y los avisos sobre claves que el motor ya no usa. */
export interface ParsedConfig { config: WrappedConfig; notes: string[] }

/** Avisos sobre claves de versiones anteriores. Nunca son errores: la configuración antigua sigue leyéndose. */
export function legacyNotes(raw: unknown): string[] {
  const notes: string[] = [];
  if (!raw || typeof raw !== 'object') return notes;
  const r = raw as Record<string, unknown>;
  if ('edition' in r) {
    notes.push(r.edition === 'team'
      ? 'La clave «edition» está obsoleta y se ignora: el motor tiene una sola edición. Las pantallas de equipo se aportan con un módulo; añádalo en «modules», por ejemplo «modules: [./ruta/del/módulo]».'
      : 'La clave «edition» está obsoleta y se ignora: el motor tiene una sola edición. Elimínela de la configuración.');
  }
  if ('impact' in r) {
    notes.push('La clave «impact» está obsoleta y se ignora: los datos adicionales por persona los lee un módulo. Active el módulo que los produce en «modules» y mueva allí la ruta del archivo (en «options») si hace falta.');
  }
  return notes;
}

export function parseConfigDetailed(yamlText: string): ParsedConfig {
  const raw = parse(yamlText) ?? {};
  const r = ConfigSchema.safeParse(raw);
  if (r.success) return { config: r.data, notes: legacyNotes(raw) };
  const lines = r.error.issues.map((i) => `  - ${i.path.length ? i.path.join(".") : "(raíz)"}: ${i.message}`);
  throw new Error(['La configuración no es válida:', ...lines].join('\n'));
}

export function parseConfig(yamlText: string): WrappedConfig {
  return parseConfigDetailed(yamlText).config;
}

/** Módulo de la configuración con su forma completa. */
export interface ModuleRef { path: string; options: Record<string, unknown> }
export function moduleRefs(cfg: Pick<WrappedConfig, 'modules'>): ModuleRef[] {
  return cfg.modules.map((m) => (typeof m === 'string' ? { path: m, options: {} } : { path: m.path, options: m.options }));
}
/** Coincidencia sencilla con comodines * para nombres de repositorio. */
export function matchGlob(pattern: string, name: string): boolean {
  const re = new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*+/g, '.*') + '$', 'i');
  return re.test(name);
}

export function repoAllowed(filter: z.infer<typeof repoFilter>, name: string, flags: { archived?: boolean; fork?: boolean }): boolean {
  if (flags.archived && !filter.archived) return false;
  if (flags.fork && !filter.forks) return false;
  if (!filter.include.some((p) => matchGlob(p, name))) return false;
  if (filter.exclude.some((p) => matchGlob(p, name))) return false;
  return true;
}
