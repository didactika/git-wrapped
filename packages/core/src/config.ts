import './zodcfg';
import { parse } from 'yaml';
import { z } from 'zod';
import { LANG_CODE, SAFE_ID, SAFE_ID_HELP, isSafeId, trimSlashes } from './security';
import { ACCOUNT_PLATFORMS, ACCOUNT_PLATFORM_MESSAGE, PLATFORMS, SOURCE_SCHEMAS, accountHostIssue, serverHost, type RepoFilter } from './platforms';
import { AnalyticsSchema } from './analyticscfg';

const GUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const account = z.object({
  /** Cualquier plataforma del catálogo (véase `platformCatalog()`). */
  platform: z.string().refine((p) => ACCOUNT_PLATFORMS.includes(p), { message: ACCOUNT_PLATFORM_MESSAGE }),
  /** Servidor de la cuenta. Obligatorio en las plataformas que no tienen uno propio (Gitea, Forgejo, Gerrit, Bitbucket Server, Gogs). */
  host: serverHost.optional(),
  login: z.string().min(1).max(200),
  /**
   * Solo Azure DevOps y solo para iniciar sesión en una instancia cifrada: inquilino (`tid`) e identificador de objeto (`oid`) de la
   * persona en Microsoft Entra ID. Son los únicos datos con los que el servicio de claves la reconoce y nunca se publican.
   */
  tenant: z.string().regex(GUID, 'debe ser el identificador (GUID) del inquilino de Microsoft Entra ID').optional(),
  subject: z.string().regex(GUID, 'debe ser el identificador de objeto (GUID) de la persona en Microsoft Entra ID').optional(),
}).superRefine((a, ctx) => {
  const issue = accountHostIssue(a.platform, a.host);
  if (issue) ctx.addIssue({ code: 'custom', path: ['host'], message: issue });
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
], { error: () => `tipo de fuente no válido; use uno de: ${Object.keys(SOURCE_SCHEMAS).join(', ')}` });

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
  edition: z.enum(['community', 'team']).default('community'),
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
  /** Archivo JSON con datos de impacto por persona (lo produce un proveedor externo, por ejemplo Moodle). */
  impact: z.string().optional(),
  encrypt: z.boolean().default(false),
  /** Todo el sitio es sintético (banner de demostración). */
  demo: z.boolean().default(false),
  /** Añade una persona ficticia («usuario demo») a una instancia con datos reales. */
  demo_user: z.boolean().default(false),
  /** Exportación opcional a una base de datos (véase `git-wrapped export`). El sitio no la usa. */
  analytics: AnalyticsSchema.optional(),
});

export type WrappedConfig = z.infer<typeof ConfigSchema>;
/** Una fuente de datos de la configuración, y la de un tipo concreto. */
export type Source = WrappedConfig['sources'][number];
export type SourceOf<T extends Source["type"]> = Extract<Source, { type: T }>;

const count = z.number().nonnegative();
export const ImpactDataSchema = z.object({
  accounts: count,
  teachers: count.optional(),
  students: count.optional(),
  sites: count.optional(),
  countries: count.optional(),
  courses: count.optional(),
  actions: count.optional(),
  topPlugin: z.object({ name: z.string(), accounts: count, monthly: z.array(count) }).optional(),
  hoursCovered: count.optional(),
  firstUse: z.string().optional(),
  lastUse: z.string().optional(),
  peakHour: z.string().optional(),
});

/** Archivo de impacto: `{ "<id de persona>": ImpactData }`. */
export const ImpactFileSchema = z.record(z.string(), ImpactDataSchema);

export function parseImpact(jsonText: string): z.infer<typeof ImpactFileSchema> {
  let raw: unknown;
  try { raw = JSON.parse(jsonText); } catch (e) { throw new Error(`El archivo de impacto no es JSON válido: ${(e as Error).message}`); }
  const r = ImpactFileSchema.safeParse(raw);
  if (!r.success) {
    const i = r.error.issues[0];
    throw new Error(`El archivo de impacto no es válido en «${i?.path.join('.') ?? ''}»: ${i?.message ?? ''}`);
  }
  return r.data;
}

export function parseConfig(yamlText: string): WrappedConfig {
  const raw = parse(yamlText) ?? {};
  const r = ConfigSchema.safeParse(raw);
  if (r.success) return r.data;
  const lines = r.error.issues.map((i) => `  - ${i.path.length ? i.path.join(".") : "(raíz)"}: ${i.message}`);
  throw new Error(['La configuración no es válida:', ...lines].join('\n'));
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
