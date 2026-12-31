/**
 * Model of the detail views: flat data, no DOM. The types and block builders are those of the module API,
 * so the views of the engine and those of a module are the same thing. The key of a view is resolved with `viewFor`.
 */
export * from '@git-wrapped/module-api/detail';
import type { DetailView } from '@git-wrapped/module-api/detail';

/** All the keys a view points to (to check no row is dead). */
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
export interface NavEntry {
  key: string;
  scroll: number;
}

/**
 * Navigation stack of the sheet. A view already in the stack is not stacked again: it is gone back to
 * (so month → day → month does not grow forever). The maximum depth prevents endless stacks.
 */
export class NavStack {
  private items: NavEntry[] = [];
  constructor(
    first?: string,
    private readonly max = 8,
  ) {
    if (first) this.items.push({ key: first, scroll: 0 });
  }
  get depth(): number {
    return this.items.length;
  }
  get top(): NavEntry | undefined {
    return this.items[this.items.length - 1];
  }
  /** Previous view, the one seen on going back. */
  get below(): NavEntry | undefined {
    return this.items[this.items.length - 2];
  }
  get keys(): string[] {
    return this.items.map((i) => i.key);
  }
  get canBack(): boolean {
    return this.items.length > 1;
  }
  /** Keeps the scroll position of the current view. */
  remember(scroll: number): void {
    const t = this.top;
    if (t) t.scroll = scroll;
  }
  /** Goes to a view. Returns whether it had to stack, unstack or nothing (the same view). */
  go(key: string): NavEvent {
    const t = this.top;
    if (t && t.key === key) return 'none';
    const at = this.items.findIndex((i) => i.key === key);
    if (at >= 0) {
      this.items.length = at + 1;
      return 'pop';
    }
    if (this.items.length >= this.max) this.items.splice(1, 1);
    this.items.push({ key, scroll: 0 });
    return 'push';
  }
  /** Goes back one level. Returns the view gone back to, or undefined if already on the first. */
  back(): NavEntry | undefined {
    if (this.items.length < 2) return undefined;
    this.items.pop();
    return this.top;
  }
}
