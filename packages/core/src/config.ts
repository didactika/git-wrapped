import { parse } from 'yaml';
import { z } from 'zod';

const account = z.object({ platform: z.enum(['git', 'github', 'gitlab']), host: z.string().optional(), login: z.string() });
const person = z.object({ id: z.string(), name: z.string(), accounts: z.array(account), aliases: z.array(z.string()).optional(), lang: z.string().optional() });

const repoFilter = z.object({
  include: z.array(z.string()).default(['*']),
  exclude: z.array(z.string()).default([]),
  archived: z.boolean().default(false),
  forks: z.boolean().default(false),
}).prefault({});

const source = z.discriminatedUnion('type', [
  z.object({ type: z.literal('github'), org: z.string(), token_env: z.string().default('GITHUB_TOKEN'), repos: repoFilter }),
  z.object({ type: z.literal('gitlab'), host: z.string().default('gitlab.com'), groups: z.array(z.string()), token_env: z.string().default('GITLAB_TOKEN'), repos: repoFilter }),
  z.object({ type: z.literal('git'), path: z.string(), name: z.string().optional() }),
]);

const httpsUrl = z.string().url().refine((u) => /^https?:\/\//i.test(u), 'debe ser una URL http o https');

/** Inicio de sesión del navegador. Solo datos públicos: nunca secretos. */
export const AuthSchema = z.object({
  /** OAuth App de GitHub: identificador público y URL del Worker que intercambia el código. */
  github: z.object({ client_id: z.string().min(1), proxy: httpsUrl }).optional(),
  /** Aplicaciones de GitLab (PKCE, sin secreto ni intermediario), una por instancia. */
  gitlab: z.array(z.object({ host: z.string().min(1), client_id: z.string().min(1) })).default([]),
  /** Worker que entrega la clave personal, solo para instancias cifradas. */
  key_proxy: httpsUrl.optional(),
}).default({});

export const ConfigSchema = z.object({
  auth: AuthSchema,
  /** Usuarios (login de GitHub o GitLab) con rol de administración. */
  admins: z.array(z.string().min(1)).default([]),
  title: z.string().default('Wrapped'),
  edition: z.enum(['community', 'team']).default('community'),
  languages: z.array(z.string()).default(['es', 'en']),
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
  domain: z.string().optional(),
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
});

export type WrappedConfig = z.infer<typeof ConfigSchema>;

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
  return ConfigSchema.parse(raw);
}

/** Coincidencia sencilla con comodines * para nombres de repositorio. */
export function matchGlob(pattern: string, name: string): boolean {
  const re = new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$', 'i');
  return re.test(name);
}

export function repoAllowed(filter: z.infer<typeof repoFilter>, name: string, flags: { archived?: boolean; fork?: boolean }): boolean {
  if (flags.archived && !filter.archived) return false;
  if (flags.fork && !filter.forks) return false;
  if (!filter.include.some((p) => matchGlob(p, name))) return false;
  if (filter.exclude.some((p) => matchGlob(p, name))) return false;
  return true;
}
