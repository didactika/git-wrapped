export const esc = (s: unknown): string =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document): T => root.querySelector(sel) as T;
export const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document): T[] => [...root.querySelectorAll(sel)] as T[];

/** Línea de texto que aparece desde abajo, con retraso escalonado. */
export const rv = (html: string, i = 0, cls = ''): string => `<span class="rv${cls ? ' ' + cls : ''}" style="--i:${i}"><span>${html}</span></span>`;

/** Odómetro: cada cifra es una columna que rueda hasta su valor. */
export function odo(value: number, fmt: (n: number) => string): string {
  const s = fmt(value);
  let c = 0;
  let h = `<span class="odo" role="img" aria-label="${esc(s)}">`;
  for (const ch of s) {
    if (/\d/.test(ch)) {
      let st = '';
      // La primera columna toma el ancho de su cifra final, para que un «1» no quede sangrado.
      const lead = c === 0;
      for (let q = 0; q < 20; q++) st += `<i${lead && q % 10 === Number(ch) ? ' class="f"' : ''}>${q % 10}</i>`;
      h += `<span class="col${lead ? ' lead' : ''}" aria-hidden="true" style="--d:${Number(ch) + 10};--c:${c++}"><span class="strip">${st}</span></span>`;
    } else h += `<span class="sep">${esc(ch)}</span>`;
  }
  return h + '</span>';
}

export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const PAL: Record<string, string> = {
  blue: '#2E3BFF', orange: '#FF5B1F', mint: '#2FE0B0', pink: '#FF9AD5', lemon: '#F2E63D', violet: '#6A3DF0', cyan: '#19B5D8', ink: '#10121C', white: '#FFFFFF',
};

/** Iconos de insignias (viewBox 24). */
export const IC: Record<string, string> = {
  arrows: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>', one: '<path d="M9 7l3-3v16"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  book: '<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>', check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  triple: '<path d="M5 6l6 6-6 6M12 6l6 6-6 6"/>', bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>', drops: '<path d="M8 4c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9zM17 10c2 2 3 3 3 5a3 3 0 0 1-6 0c0-2 1-3 3-5z"/>',
  eraser: '<path d="M4 16l9-9 6 6-6 6H8z"/><path d="M9 21h11"/>', moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  flame: '<path d="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>', star: '<path d="M12 2l3 7 7 .6-5.3 4.8 1.6 7.1L12 17.8 5.7 21.5l1.6-7.1L2 9.6 9 9z"/>',
  crown: '<path d="M3 18h18l1-11-5 4-5-7-5 7-5-4z"/>', gift: '<rect x="4" y="9" width="16" height="11"/><path d="M12 9v11M4 13h16M12 9c-4 0-5-5-1-5 2 0 1 5 1 5zM12 9c4 0 5-5 1-5-2 0-1 5-1 5z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
};
/** Solo claves propias de IC: un identificador como «constructor» o «__proto__» (que puede venir de reglas propias) no llega al HTML. */
export const icon = (k: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${Object.hasOwn(IC, k) ? IC[k] : IC.star}</svg>`;

/** Emblemas de arquetipos (viewBox 64). */
export const GL: Record<string, string> = {
  scalpel: '<path d="M10 54L48 10l6 6L16 58z"/><path d="M40 20l6 6"/>', compass: '<circle cx="32" cy="32" r="22"/><path d="M32 14l6 18-6 18-6-18z"/>',
  cathedral: '<path d="M14 54V30a18 18 0 0 1 36 0v24M22 54V32a10 10 0 0 1 20 0v22M8 54h48"/>',
  garden: '<path d="M32 56V30M32 34C32 22 22 18 12 20c0 12 8 18 20 14M32 30C32 18 42 12 52 14c0 12-8 18-20 16"/>',
  lighthouse: '<path d="M24 56l4-34h8l4 34zM26 22l6-8 6 8M10 20l14 3M54 20l-14 3M8 56h48"/>', rosetta: '<path d="M10 12h30v20H24l-8 8v-8h-6zM30 28h24v20h-4v8l-8-8H30z"/>',
  fire: '<path d="M32 8c8 12 16 18 16 30a16 16 0 0 1-32 0c0-8 4-12 8-16 0 6 3 9 6 9-2-8 0-16 2-23z"/>', flask: '<path d="M26 8h12M28 8v18L12 52a4 4 0 0 0 4 6h32a4 4 0 0 0 4-6L36 26V8M20 44h24"/>',
  clock: '<circle cx="32" cy="32" r="22"/><path d="M32 18v14l9 6"/>', storm: '<path d="M36 6L16 36h14l-4 22 22-32H34z"/>',
  bridge: '<path d="M26.7 34.7a13.3 13.3 0 0 0 20.1 1.4l8-8a13.3 13.3 0 0 0-18.9-18.9l-4.6 4.6M37.3 29.3a13.3 13.3 0 0 0-20.1-1.4l-8 8a13.3 13.3 0 0 0 18.9 18.9l4.6-4.6"/>',
  strata: '<path d="M8 54h48M14 44h36M20 34h24M26 24h12M32 14v6"/>',
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/**
 * Pasa a la lengua de la persona las marcas de tiempo de la fuente de impacto ("Tue 10:00", "01-01 00:04").
 * Lo que no encaja con esos formatos se devuelve tal cual.
 */
export function localTime(locale: string, s: string): string {
  const w = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(\d{1,2}:\d{2})$/.exec(s);
  if (w) return `${new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + WEEKDAYS.indexOf(w[1] as string))))} ${w[2]}`;
  const d = /^(\d{2})-(\d{2})\s+(\d{1,2}:\d{2})$/.exec(s);
  if (d) return `${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, Number(d[1]) - 1, Number(d[2]))))} ${d[3]}`;
  return s;
}
