/**
 * Modelo de las vistas de detalle: datos planos, sin DOM. Los tipos y los constructores de bloques son los de la API de módulos,
 * para que las vistas del motor y las de un módulo sean la misma cosa. La clave de una vista se resuelve con `viewFor`.
 */
export * from '@git-wrapped/module-api/detail';
import type { DetailView } from '@git-wrapped/module-api/detail';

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
