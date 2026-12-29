import './zodcfg';
import { parse } from 'yaml';
import { DEFAULT_ROLLOVER } from './period';
import { z } from 'zod';
import { LANG_CODE, SAFE_ID, SAFE_ID_HELP, isSafeId, trimSlashes } from './security';
import { usesNumericId } from './identity';
import { ACCOUNT_PLATFORMS, ACCOUNT_PLATFORM_MESSAGE, PLATFORMS, SOURCE_SCHEMAS, accountHostIssue, serverHost, type RepoFilter } from './platforms';
import { AnalyticsSchema } from './analyticscfg';

/** Un día que existe todos los años, escrito MM-DD. */
const isMonthDay = (v: string): boolean => {
  const m = /^(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const month = Number(m[1]); const day = Number(m[2]);
  return month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(2023, month, 0)).getUTCDate();
};

const GUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/** Un módulo: «ruta-o-paquete» o `{ path, options }`. */
const moduleSpec = z.union([
  z.string().trim().min(1).max(300),
  z.object({ path: z.string().trim().min(1).max(300), options: z.record(z.string(), z.unknown()).default({}) }).strict(),
]);

const account = z.object({
  /** Cualquier plataforma del catálogo (véase `platformCatalog()`). */
  platform: z.string().refine((p) => ACCOUNT_PLATFORMS.includes(p), { message: ACCOUNT_PLATFORM_MESSAGE }),
  /** Servidor de la cuenta. Obligatorio en las plataformas que no tienen uno propio (Gitea, Forgejo, Gerrit, Bitbucket Server, Gogs). */
  host: serverHost.optional(),
  login: z.string().min(1).max(200),
  /**
   * GitHub, GitLab y la familia de Gitea: identificador numérico de la cuenta. Fijado aquí, la cuenta solo se reconoce mientras el
   * proveedor dé ese mismo identificador, aunque otra persona registre después el nombre de usuario.
   */
  id: z.union([z.number().int().positive().max(Number.MAX_SAFE_INTEGER), z.string().regex(/^[1-9]\d{0,19}$/, 'debe ser el identificador numérico de la cuenta')]).transform(String).optional(),
  /**
   * Solo Azure DevOps y solo para iniciar sesión en una instancia cifrada: inquilino (`tid`) e identificador de objeto (`oid`) de la
   * persona en Microsoft Entra ID. Son los únicos datos con los que el servicio de claves la reconoce y nunca se publican.
   */
  tenant: z.string().regex(GUID, 'debe ser el identificador (GUID) del inquilino de Microsoft Entra ID').optional(),
  subject: z.string().regex(GUID, 'debe ser el identificador de objeto (GUID) de la persona en Microsoft Entra ID').optional(),
}).superRefine((a, ctx) => {
  const issue = accountHostIssue(a.platform, a.host);
  if (issue) ctx.addIssue({ code: 'custom', path: ['host'], message: issue });
  if (a.id !== undefined && !usesNumericId(a.platform)) ctx.addIssue({ code: 'custom', path: ['id'], message: 'solo se admite en cuentas de github, gitlab, gitea, forgejo y codeberg' });
  for (const f of ['tenant', 'subject'] as const) {
    if (a[f] !== undefined && a.platform !== 'azure-devops') ctx.addIssue({ code: 'custom', path: [f], message: 'solo se admite en cuentas de azure-devops' });
  }
  if (a.platform === 'azure-devops' && (a.tenant === undefined) !== (a.subject === undefined)) {
    ctx.addIssue({ code: 'custom', path: [a.tenant === undefined ? 'tenant' : 'subject'], message: '«tenant» y «subject» van juntos' });
  }
});
const person = z.object({
  id: z.string().regex(SAFE_ID, `identificador no válido: ${SAFE_ID_HELP}`).refine(isSafeId, 'no puede contener «..»'),
  name: z.string().min(1).max(200), accounts: z.array(account), aliases: z.array(z.string().max(200)).optional(), lang: z.string().regex(LANG_CODE).optional(),
});

/** Una fuente de datos: el tipo decide el resto de campos (véase `PLATFORMS`). */
const source = z.discriminatedUnion('type', [
  SOURCE_SCHEMAS.github, SOURCE_SCHEMAS.gitlab, SOURCE_SCHEMAS.bitbucket, SOURCE_SCHEMAS['bitbucket-server'], SOURCE_SCHEMAS.gitea,
  SOURCE_SCHEMAS.forgejo, SOURCE_SCHEMAS.codeberg, SOURCE_SCHEMAS.gogs, SOURCE_SCHEMAS['azure-devops'], SOURCE_SCHEMAS.sourcehut,
  SOURCE_SCHEMAS.gerrit, SOURCE_SCHEMAS.git, SOURCE_SCHEMAS['git-remote'],
], { error: () => `tipo de fuente no válido; usa uno de: ${Object.keys(SOURCE_SCHEMAS).join(', ')}` });

const httpsUrl = z.string().url('debe ser una URL completa, por ejemplo https://wrapped-auth.example.org').refine((u) => /^https?:\/\//i.test(u), 'debe empezar por http:// o https://');

const hostname = z.string().min(1).transform((h) => trimSlashes(h.trim().toLowerCase().replace(/^https?:\/\//, '')))
  .refine((h) => /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?(:\d{1,5})?$/.test(h), 'debe ser un nombre de servidor, por ejemplo gitlab.example.com');

/** Tipos de proveedor de inicio de sesión: las plataformas del catálogo que ofrecen un flujo web. */
export const AUTH_TYPES = ['github', 'gitlab', 'gitea', 'forgejo', 'codeberg', 'bitbucket', 'azure-devops'] as const;
export type AuthType = (typeof AUTH_TYPES)[number];
const tenant = z.string().regex(/^(organizations|common|consumers|[0-9a-fA-F-]{36}|[A-Za-z0-9][A-Za-z0-9.-]{0,100})$/, 'debe ser «organizations», «common», un identificador de inquilino o un dominio');
const GITEA_FAMILY = ['gitea', 'forgejo', 'codeberg'];

/**
 * Un proveedor de inicio de sesión. GitHub y Bitbucket Cloud necesitan el servicio de autenticación (`proxy`), que guarda el secreto de la
 * aplicación. GitLab, Gitea, Forgejo, Codeberg y Azure DevOps usan PKCE, sin secreto; el servicio solo se usa en Gitea, Forgejo y
 * Codeberg cuando la instancia no permite CORS.
 */
const provider = z.object({
  type: z.enum(AUTH_TYPES, { message: `debe ser uno de: ${AUTH_TYPES.join(', ')}` }),
  /** Texto del botón. Por defecto, el nombre de la plataforma o la dirección de la instancia. */
  label: z.string().trim().min(1).max(40).optional(),
  /** GitLab, Gitea, Forgejo y Codeberg (incluye instancias autoalojadas). */
  host: hostname.optional(),
  client_id: z.string().trim().min(1, 'no puede estar vacío'),
  /** Dirección del servicio de autenticación. */
  proxy: httpsUrl.optional(),
  /** Solo Azure DevOps: inquilino de Microsoft Entra. Por defecto «organizations». */
  tenant: tenant.optional(),
  /** Posición del botón: de menor a mayor. Por defecto, el orden de la lista. */
  order: z.number().int().optional(),
  /** Con `false` el proveedor se configura pero no se publica ni se ofrece. */
  visible: z.boolean().default(true),
}).strict().superRefine((p, ctx) => {
  const bad = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
  const name = PLATFORMS[p.type].name;
  const family = GITEA_FAMILY.includes(p.type);
  if (p.type === 'github' || p.type === 'bitbucket') {
    if (!p.proxy) bad('proxy', `es obligatorio con ${name}: dirección del servicio de autenticación`);
  } else if (p.proxy && !family) {
    bad('proxy', `${name} usa PKCE y no necesita «proxy»`);
  }
  if (!(p.type === 'gitlab' || family) && p.host) bad('host', `${name} no admite «host»${p.type === 'github' ? '; solo github.com' : ''}`);
  if ((p.type === 'gitea' || p.type === 'forgejo') && !p.host) bad('host', `es obligatorio con ${name}: nombre del servidor, por ejemplo git.example.com`);
  if (p.tenant && p.type !== 'azure-devops') bad('tenant', '«tenant» solo existe con azure-devops');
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
    const k = `${p.type}:${p.host ?? ""}:${p.tenant ?? ""}`;
    if (seen.has(k)) ctx.addIssue({ code: 'custom', path: ['providers'], message: `el proveedor ${p.type}${p.host ? ' ' + p.host : ''} está repetido` });
    seen.add(k);
  });
}).prefault({});

type AuthInput = {
  providers: z.infer<typeof provider>[]; github?: { client_id: string; proxy: string };
  gitlab: { host: string; client_id: string }[]; key_proxy?: string;
};

export interface ResolvedProvider {
  type: AuthType; label: string; host?: string; tenant?: string; clientId: string; proxy?: string; order: number;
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
      const host = p.type === 'gitlab' ? (p.host ?? 'gitlab.com') : p.type === 'codeberg' ? (p.host ?? 'codeberg.org') : GITEA_FAMILY.includes(p.type) ? p.host : undefined;
      const tenantId = p.type === 'azure-devops' ? (p.tenant ?? 'organizations') : undefined;
      const hostLabel = p.type === 'codeberg' ? 'Codeberg' : host;
      return {
        type: p.type, label: p.label ?? hostLabel ?? PLATFORMS[p.type].name, ...(host ? { host } : {}), ...(tenantId ? { tenant: tenantId } : {}),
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
    start: z.string().refine(isMonthDay, 'debe ser un día del año con la forma MM-DD, por ejemplo 09-01 (el 29 de febrero no vale)').optional(),
    months: z.number().int().min(1).max(60).optional(),
    compare_previous: z.boolean().default(false),
    /** MM-DD desde el que, con «calendar-year» y sin «year», el año nuevo es el actual. Hasta entonces lo es el que acaba de terminar. */
    rollover: z.string().refine(isMonthDay, 'debe ser un día del año con la forma MM-DD, por ejemplo 02-01 (el 29 de febrero no vale)').default(DEFAULT_ROLLOVER),
  }).prefault({}),
  publish_on: z.string().regex(/^\d{2}-\d{2}$/).optional(),
  /** public: solo repositorios públicos. all: todo lo que el token pueda leer. */
  visibility: z.enum(['public', 'all']).default('public'),
  /** Confirmación de que un sitio sin cifrar puede publicar lo leído de repositorios privados (nombres y mensajes de commit). */
  publish_private_data_unencrypted: z.boolean().default(false),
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
  /** Exportación opcional a una base de datos (véase `git-wrapped export`). El sitio no la usa. */
  analytics: AnalyticsSchema.optional(),
}).superRefine((c, ctx) => {
  if (c.visibility === 'all' && !c.encrypt && !c.publish_private_data_unencrypted) {
    ctx.addIssue({ code: 'custom', path: ['publish_private_data_unencrypted'], message: 'con «visibility: all» y sin «encrypt: true» el sitio publica en archivos legibles los nombres de los repositorios privados y sus mensajes de commit. Activa «encrypt: true» o, si es lo que quieres, añade «publish_private_data_unencrypted: true»' });
  }
});

export type WrappedConfig = z.infer<typeof ConfigSchema>;
/** Una fuente de datos de la configuración, y la de un tipo concreto. */
export type Source = WrappedConfig['sources'][number];
export type SourceOf<T extends Source["type"]> = Extract<Source, { type: T }>;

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
    notes.push('La clave «impact» está obsoleta y se ignora: los datos adicionales por persona los lee un módulo. Activa el módulo que los produce en «modules» y mueve allí la ruta del archivo (en «options») si hace falta.');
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

export function repoAllowed(filter: RepoFilter, name: string, flags: { archived?: boolean; fork?: boolean }): boolean {
  if (flags.archived && !filter.archived) return false;
  if (flags.fork && !filter.forks) return false;
  if (!filter.include.some((p) => matchGlob(p, name))) return false;
  if (filter.exclude.some((p) => matchGlob(p, name))) return false;
  return true;
}
