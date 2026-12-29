import { PLATFORM_LIST, isPlatformId, type LineSupport, type PlatformInfo } from '@git-wrapped/core';

const LINES: Record<LineSupport, string> = { exact: 'exactas', estimated: 'estimadas', files: 'solo archivos', none: 'no' };
const yn = (b: boolean): string => (b ? 'sí' : 'no');

/** Texto del catálogo de plataformas: nombre, tipo, campos, variable del token, permisos y qué métricas aporta cada una. */
export function formatCatalog(list: PlatformInfo[] = PLATFORM_LIST, lang: 'es' | 'en' = 'es'): string {
  const out: string[] = [];
  for (const p of list) {
    const c = p.capabilities;
    out.push(`${p.id}  (${p.name})`);
    out.push(`  ${p.help[lang]}`);
    const fields = p.fields.map((f) => `${f.name}${f.required ? '*' : ''}`).join(', ');
    out.push(`  campos: ${fields}`);
    if (p.tokenEnv) out.push(`  token: variable ${p.tokenEnv}${p.userEnv ? ` (y ${p.userEnv} con el usuario)` : ''}`);
    if (p.defaultHost) out.push(`  servidor por defecto: ${p.defaultHost}`);
    out.push(`  permisos mínimos: ${p.permissions.join('; ')}`);
    out.push(`  datos: commits ${yn(c.commits)}, líneas ${LINES[c.lines]}, lenguajes ${c.languages === 'none' ? 'no' : c.languages === 'exact' ? 'exactos' : 'estimados'}, PR ${yn(c.pulls)}, revisiones ${yn(c.reviews)}, incidencias ${yn(c.issues)}, pipelines ${yn(c.pipelines)}`);
    out.push(`  inicio de sesión: ${p.oauth ? (p.oauth.flow === 'pkce' ? 'sí (PKCE)' : 'sí (con el servicio de autenticación)') : 'no'}`);
    out.push('');
  }
  out.push('* campo obligatorio. Los tokens se leen siempre de variables de entorno, nunca de la configuración.');
  return out.join('\n');
}

/** Fuente de ejemplo de una plataforma, indentada como elemento de `sources:`. */
export function sourceExample(id: string): string | null {
  if (!isPlatformId(id)) return null;
  const lines = PLATFORM_LIST.find((p) => p.id === id)?.example.split('\n') ?? [];
  return lines.map((l, i) => (i === 0 ? `  - ${l}` : `    ${l}`)).join('\n');
}

/** Archivo de configuración de ejemplo con una fuente de la plataforma elegida. */
export function exampleConfig(platform = 'github'): string {
  const src = sourceExample(platform);
  if (!src) throw new Error(`Plataforma desconocida: «${platform}». Usa una de: ${PLATFORM_LIST.map((p) => p.id).join(', ')}.`);
  return `# Configuración de git-wrapped. Documentación: https://docs.didactika.org
title: Mi equipo
# Módulos que añaden datos, pantallas o reglas propias (rutas de este repositorio).
# modules: [./modules/mine]
languages: [es, en]
timezone: Europe/Madrid
period:
  mode: calendar-year        # calendar-year | rolling-12-months | half-year | quarter | three-years | custom
  # mode: custom, start: "09-01", months: 12   (desde un día y mes elegidos)
publish_on: "12-01"          # día en que se genera el Wrapped (MM-DD)
visibility: public           # public: solo repositorios públicos. all: todo lo que el token pueda leer
# Con «visibility: all» y sin «encrypt: true» hay que confirmar que el sitio publique datos privados legibles:
# publish_private_data_unencrypted: true
people_mode: all-contributors
history: all
# Plataformas admitidas: ${PLATFORM_LIST.map((p) => p.id).join(', ')}. Consulta: git-wrapped sources list
sources:
${src}
people: []
exclude: []
`;
}
