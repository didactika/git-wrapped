/**
 * Modelo de las vistas de detalle: datos planos, sin DOM. Una vista es una cabecera más una lista de bloques;
 * cualquier fila, barra o chip con `to` abre otra vista (la clave se resuelve con `viewFor`).
 */

export interface Metric { label: string; value: number; decimals?: number; prefix?: string; suffix?: string; note?: string }
/** Punto de una serie. `label` es la marca del eje y `text` lo que se lee al enfocarlo. */
export interface Point { label: string; value: number; text: string; to?: string; current?: boolean; /** Parte del valor que se pinta aparte (por ejemplo, los pipelines fallidos dentro del total). */ fail?: number }
/** Leyenda de una serie apilada: lo que es el total sin la parte aparte, y la parte aparte. */
export interface Stack { rest: string; part: string }
export interface Row { label: string; value?: string; sub?: string; /** 0..1, longitud de la barra. */ share?: number; to?: string; current?: boolean; lead?: string }
export interface Chip { label: string; to?: string; on?: boolean }
export interface Part { label: string; value: string; target: string; met: boolean }

export type Block =
  | { kind: 'metrics'; items: Metric[] }
  | { kind: 'ring'; ratio: number; value: string; label: string }
  | { kind: 'series'; title?: string; style: 'bars' | 'line'; points: Point[]; stack?: Stack }
  | { kind: 'ranking'; title?: string; rows: Row[] }
  | { kind: 'list'; title?: string; rows: Row[] }
  | { kind: 'chips'; title?: string; chips: Chip[] }
  | { kind: 'progress'; title?: string; ratio: number; caption: string; parts: Part[] }
  | { kind: 'text'; text: string };

export interface DetailView {
  /** Clave con la que se pidió (`day:2025-03-04`). */
  key: string;
  kicker?: string;
  title: string;
  subtitle?: string;
  /** Nombre de un icono de insignia (`IC`) o de un emblema; si falta, se pinta un punto. */
  icon?: string;
  /** Paleta propia de la vista (un lenguaje lleva el color que tiene en la pantalla). */
  tone?: Tone;
  /** Color CSS de la medalla de la cabecera; por defecto el primario. */
  accent?: string;
  blocks: Block[];
}

/** Paletas de una hoja: cada una tiene su versión AA para tema claro y oscuro (story.css, `data-tone`). */
export const TONES = ['blue', 'orange', 'violet', 'mint', 'pink', 'lemon', 'cyan', 'slate'] as const;
export type Tone = (typeof TONES)[number];
/** La paleta de una pantalla: su fondo, o su color destacado cuando el fondo es tinta o limón. */
export function toneOf(c: readonly string[]): Tone {
  const main = c[0] === 'ink' || c[0] === 'lemon' ? c[2] : c[0];
  return TONES.find((v) => v === main) ?? 'slate';
}
/** Color de cada lenguaje en la pantalla de lenguajes, por puesto (el resto, neutro). */
export const LANG_COLORS = ['lemon', 'pink', 'mint', 'orange', 'white'] as const;
export const langTone = (rank: number): Tone => TONES.find((v) => v === LANG_COLORS[rank]) ?? 'slate';

export const metrics = (...items: Metric[]): Block => ({ kind: 'metrics', items });
export const ring = (ratio: number, value: string, label: string): Block => ({ kind: 'ring', ratio: Math.max(0, Math.min(1, ratio)), value, label });
export const series = (points: Point[], title?: string, style: 'bars' | 'line' = 'bars', stack?: Stack): Block => ({ kind: 'series', title, style, points, ...(stack ? { stack } : {}) });
export const ranking = (rows: Row[], title?: string): Block => ({ kind: 'ranking', title, rows });
export const list = (rows: Row[], title?: string): Block => ({ kind: 'list', title, rows });
export const chips = (items: Chip[], title?: string): Block => ({ kind: 'chips', title, chips: items });
export const progress = (ratio: number, caption: string, parts: Part[], title?: string): Block => ({ kind: 'progress', title, ratio: Math.max(0, Math.min(1, ratio)), caption, parts });
export const text = (t: string): Block => ({ kind: 'text', text: t });

/** Clave de una vista: `tipo:argumento`. */
export const keyOf = (kind: string, arg = ''): string => (arg ? `${kind}:${arg}` : kind);
export function parseKey(key: string): { kind: string; arg: string } {
  const i = key.indexOf(':');
  return i < 0 ? { kind: key, arg: '' } : { kind: key.slice(0, i), arg: key.slice(i + 1) };
}

/** Todas las claves a las que apunta una vista (para comprobar que ninguna fila está muerta). */
export function targets(v: DetailView): string[] {
  const out: string[] = [];
  for (const b of v.blocks) {
    if (b.kind === 'series') b.points.forEach((p) => p.to && out.push(p.to));
    else if (b.kind === 'ranking' || b.kind === 'list') b.rows.forEach((r) => r.to && out.push(r.to));
    else if (b.kind === 'chips') b.chips.forEach((c) => c.to && out.push(c.to));
  }
  return out;
}

export type NavEvent = 'push' | 'pop' | 'none';
export interface NavEntry { key: string; scroll: number }

/**
 * Pila de navegación de la hoja. Una vista que ya está en la pila no se apila otra vez: se vuelve a ella
 * (así, mes → día → mes no crece sin fin). La profundidad máxima evita pilas interminables.
 */
export class NavStack {
  private items: NavEntry[] = [];
  constructor(first?: string, private readonly max = 8) { if (first) this.items.push({ key: first, scroll: 0 }); }
  get depth(): number { return this.items.length; }
  get top(): NavEntry | undefined { return this.items[this.items.length - 1]; }
  /** Vista anterior, la que se vería al volver. */
  get below(): NavEntry | undefined { return this.items[this.items.length - 2]; }
  get keys(): string[] { return this.items.map((i) => i.key); }
  get canBack(): boolean { return this.items.length > 1; }
  /** Guarda la posición de desplazamiento de la vista actual. */
  remember(scroll: number): void { const t = this.top; if (t) t.scroll = scroll; }
  /** Va a una vista. Devuelve si hubo que apilar, desapilar o nada (la misma vista). */
  go(key: string): NavEvent {
    const t = this.top;
    if (t && t.key === key) return 'none';
    const at = this.items.findIndex((i) => i.key === key);
    if (at >= 0) { this.items.length = at + 1; return 'pop'; }
    if (this.items.length >= this.max) this.items.splice(1, 1);
    this.items.push({ key, scroll: 0 });
    return 'push';
  }
  /** Vuelve un nivel. Devuelve la vista a la que se vuelve, o undefined si ya estaba en la primera. */
  back(): NavEntry | undefined {
    if (this.items.length < 2) return undefined;
    this.items.pop();
    return this.top;
  }
}
