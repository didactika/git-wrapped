/** What happens on screen, as the music sees it: the hits that go with the animations of each screen. Times are in seconds from the moment the screen appears. */
export interface Planned {
  name: string;
  after: number;
  o?: { dur?: number; n?: number; vel?: number; i?: number; even?: boolean };
}

/** The parts of a screen that make a sound. */
export interface Shape {
  /** Columns of the rolling odometer. */
  odoCols: number;
  /** Numbers that count up with a script. */
  counts: number;
  /** A very large headline or figure. */
  big: boolean;
  /** Items that appear one after another. */
  items: number;
}

/** Items that come in one after another: where to find them, when the first appears and the gap between two (from the CSS of the screen). */
export interface Stagger {
  sel: string;
  start: number;
  step: number;
  hit: 'chime' | 'tick';
}

/** Animations of the screens that modules add. */
const MODULE_PLAN = new Map<string, { stagger?: Stagger; hits?: Planned[] }>();
export const registerChoreo = (slide: string, plan: { stagger?: Stagger; hits?: Planned[] }): void => {
  MODULE_PLAN.set(slide, plan);
};
export const clearModuleChoreo = (): void => MODULE_PLAN.clear();
const staggerOf = (slide: string): Stagger | undefined =>
  Object.hasOwn(STAGGERS, slide) ? STAGGERS[slide] : MODULE_PLAN.get(slide)?.stagger;
export const STAGGERS: Record<string, Stagger> = {
  streak: { sel: '.streak i, .streak button', start: 0.5, step: 0.1, hit: 'tick' },
  words: { sel: '.cloud button, .cloud b', start: 0.4, step: 0.08, hit: 'chime' },
  repos: { sel: '.rank li', start: 0.4, step: 0.12, hit: 'chime' },
  pipes: { sel: '.pipes i', start: 0.4, step: 0.04, hit: 'tick' },
  net: { sel: '.net .nd', start: 1, step: 0.12, hit: 'chime' },
  badges: { sel: '.bd', start: 0.45, step: 0.16, hit: 'chime' },
};

/** Reads the shape of a screen from its markup. */
export function describe(el: Pick<Element, 'querySelectorAll'>, slide: string): Shape {
  const st = staggerOf(slide);
  return {
    odoCols: el.querySelectorAll('.odo .col').length,
    counts: el.querySelectorAll('[data-count]').length,
    big: el.querySelectorAll('.huge,.mega,.arch').length > 0,
    items: st ? el.querySelectorAll(st.sel).length : 0,
  };
}

/** The hits of one screen: the figure that rolls gets a ratchet that slows down and an impact when it lands, the items that appear get a tick or a chime each, and the big moments get their own. */
export function planFor(slide: string, s: Shape): Planned[] {
  const out: Planned[] = [];
  const st = staggerOf(slide);
  if (st && s.items > 0) {
    if (st.hit === 'chime')
      for (let i = 0; i < Math.min(s.items, 9); i++)
        out.push({ name: 'chime', after: st.start + i * st.step + 0.1, o: { i, vel: 0.8 } });
    else {
      const n = Math.min(s.items, 40);
      const every = Math.max(1, Math.ceil(0.07 / st.step));
      const k = Math.ceil(n / every);
      out.push({
        name: 'ratchet',
        after: st.start + 0.05,
        o: { dur: Math.max(0.3, (n - 1) * st.step), n: k, even: true, vel: 0.7 },
      });
    }
  }
  if (s.odoCols > 0) {
    const roll = 0.12 * (s.odoCols - 1);
    out.push(
      { name: 'ratchet', after: 0.45, o: { dur: 1.2 + roll, n: 8 + 2 * s.odoCols, vel: 0.8 } },
      { name: 'impact', after: 1.9 + roll, o: { vel: 0.8 } },
    );
  } else if (s.counts > 0 && !st) {
    out.push(
      { name: 'ratchet', after: 0.05, o: { dur: 1.4, n: 12, vel: 0.8 } },
      { name: 'impact', after: 1.55, o: { vel: 0.7 } },
    );
  } else if (s.big) out.push({ name: 'impact', after: 0.5, o: { vel: 0.75 } });
  const extra: Record<string, Planned[]> = {
    open: [{ name: 'reveal', after: 1.2, o: { vel: 0.8 } }],
    calendar: [{ name: 'reveal', after: 0.7 }],
    biggest: [{ name: 'impact', after: 1.1, o: { vel: 0.95 } }],
    clock: [{ name: 'reveal', after: 0.9, o: { i: 3 } }],
    chrono: [{ name: 'impact', after: 0.6, o: { vel: 0.5 } }],
    reviews: [{ name: 'ratchet', after: 0.45, o: { dur: 1.4, n: 10, even: true, vel: 0.8 } }],
    growth: [{ name: 'reveal', after: 1.4, o: { i: 3 } }],
    archetype: [
      { name: 'reveal', after: 0.9, o: { vel: 0.9 } },
      { name: 'impact', after: 1.1, o: { vel: 0.75 } },
    ],
    print: [{ name: 'ratchet', after: 0.6, o: { dur: 2.2, n: 22, even: true, vel: 0.7 } }],
    share: [{ name: 'confetti', after: 0.5, o: { vel: 0.9 } }],
  };
  return [...out, ...(Object.hasOwn(extra, slide) ? extra[slide]! : (MODULE_PLAN.get(slide)?.hits ?? []))];
}
