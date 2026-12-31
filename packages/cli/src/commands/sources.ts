import { PLATFORM_LIST, isPlatformId, type LineSupport, type PlatformInfo } from '@git-wrapped/core';

const LINES: Record<LineSupport, string> = { exact: 'exact', estimated: 'estimated', files: 'files only', none: 'no' };
const yn = (b: boolean): string => (b ? 'yes' : 'no');

/** Text of the platform catalogue: name, type, fields, token variable, permissions and which metrics each one gives. */
export function formatCatalog(list: PlatformInfo[] = PLATFORM_LIST, lang: 'es' | 'en' = 'en'): string {
  const out: string[] = [];
  for (const p of list) {
    const c = p.capabilities;
    out.push(`${p.id}  (${p.name})`);
    out.push(`  ${p.help[lang]}`);
    const fields = p.fields.map((f) => `${f.name}${f.required ? '*' : ''}`).join(', ');
    out.push(`  fields: ${fields}`);
    if (p.tokenEnv) out.push(`  token: variable ${p.tokenEnv}${p.userEnv ? ` (and ${p.userEnv} with the user)` : ''}`);
    if (p.defaultHost) out.push(`  default server: ${p.defaultHost}`);
    out.push(`  minimum permissions: ${p.permissions.join('; ')}`);
    out.push(
      `  data: commits ${yn(c.commits)}, lines ${LINES[c.lines]}, languages ${c.languages === 'none' ? 'no' : c.languages === 'exact' ? 'exact' : 'estimated'}, PR ${yn(c.pulls)}, reviews ${yn(c.reviews)}, issues ${yn(c.issues)}, pipelines ${yn(c.pipelines)}`,
    );
    out.push(
      `  sign-in: ${p.oauth ? (p.oauth.flow === 'pkce' ? 'yes (PKCE)' : 'yes (with the sign-in service)') : 'no'}`,
    );
    out.push('');
  }
  out.push('* required field. Tokens are always read from environment variables, never from the configuration.');
  return out.join('\n');
}

/** Example source of a platform, indented as an item of `sources:`. */
export function sourceExample(id: string): string | null {
  if (!isPlatformId(id)) return null;
  const lines = PLATFORM_LIST.find((p) => p.id === id)?.example.split('\n') ?? [];
  return lines.map((l, i) => (i === 0 ? `  - ${l}` : `    ${l}`)).join('\n');
}

/** Example configuration file with a source of the chosen platform. */
export function exampleConfig(platform = 'github'): string {
  const src = sourceExample(platform);
  if (!src)
    throw new Error(`Unknown platform: “${platform}”. Use one of:  ${PLATFORM_LIST.map((p) => p.id).join(', ')}.`);
  return `# git-wrapped configuration. Documentation: https://docs.didactika.org
title: My team
# Modules that add data, screens or rules of their own (paths of this repository).
# modules: [./modules/mine]
languages: [en, es]
timezone: Europe/Madrid
period:
  mode: calendar-year        # calendar-year | rolling-12-months | half-year | quarter | three-years | custom
  # mode: custom, start: "09-01", months: 12   (from a chosen day and month)
publish_on: "12-01"          # day the Wrapped is generated (MM-DD)
# Which years are published. Earlier years stay hidden until you list them in "open" (also "all", { last: 3 } or { from: 2020 });
# from "automatic_from" on, each year opens by itself on its generation day.
years: { open: [], automatic_from: ${new Date().getUTCFullYear() + 1} }
visibility: public           # public: public repositories only. all: everything the token can read
# With "visibility: all" and without "encrypt: true" you must confirm that the site publishes readable private data:
# publish_private_data_unencrypted: true
people_mode: all-contributors
history: all
# Supported platforms: ${PLATFORM_LIST.map((p) => p.id).join(', ')}. See: git-wrapped sources list
sources:
${src}
people: []
exclude: []
`;
}
