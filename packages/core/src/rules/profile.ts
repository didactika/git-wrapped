import { isBadgeShape, isRuleColor } from './choices';
import { byHandText } from './condition-text';
import { isImageUri } from './images';
import type { Stats } from '../stats/stats.types';
import type {
  MetricDef,
  ArchetypeRule,
  CondPart,
  RulePack,
  Look,
  BadgeRule,
  Rarity,
  LockedBadge,
  ProfileContext,
  ProfileResult,
  Years,
  Label,
} from './rules.types';
import { getMetric } from './metrics';
import { condProgress, inYears, evalCond } from './conditions';

const norm = (v: number, m: MetricDef) => Math.max(0, Math.min(1, (v - m.min) / (m.max - m.min)));

/** Affinity of a person with an archetype, from 0 to 1. Null if no data apply. */
export function archetypeScore(rule: ArchetypeRule, s: Stats): number | null {
  let total = 0;
  let weights = 0;
  let known = 0;
  for (const part of rule.score) {
    const m = getMetric(part.metric);
    const v = m?.get(s);
    if (v === null || v === undefined || !m) continue;
    known++;
    const n = norm(v, m);
    total += part.weight * (part.invert ? 1 - n : n);
    weights += part.weight;
  }
  return known && weights ? total / weights : null;
}

/** Minimum progress (over the threshold of the condition) for a badge to count as almost earned. */
export const NEAR_MIN_RATIO = 0.6;
/** Maximum number of almost-earned badges returned. */
export const NEAR_MAX = 3;

/** Two decimals, rounded towards the side that keeps an unmet target unmet: 94.996 never reads as 95. */
const shown = (p: CondPart): CondPart => {
  if (p.met) return { ...p, value: Math.round(p.value * 100) / 100 };
  const down = p.op === 'lt' || p.op === 'lte' || (p.op === 'between' && p.value > p.target);
  return { ...p, value: (down ? Math.ceil : Math.floor)(Math.round(p.value * 1e8) / 1e6) / 100 };
};

const lookOf = (b: { shape?: unknown; color?: unknown; image?: unknown }, pack: RulePack): Look => ({
  ...(isBadgeShape(b.shape) ? { shape: b.shape } : {}),
  ...(isRuleColor(b.color) ? { color: b.color } : {}),
  ...(imageOf(b.image, pack) ? { image: b.image as string } : {}),
});
/** The image a rule names, if the pack has it and it is an image. */
const imageOf = (id: unknown, pack: RulePack): string | undefined => {
  const uri = typeof id === 'string' && pack.images && Object.hasOwn(pack.images, id) ? pack.images[id] : undefined;
  return isImageUri(uri) ? uri : undefined;
};

const rarityOf = (b: BadgeRule): Rarity => (b.rarity === 'auto' ? 1 : b.rarity);

function lockedBadge(b: BadgeRule, s: Stats, pack: RulePack): LockedBadge {
  const badge: LockedBadge = { id: b.id, icon: b.icon ?? 'star', rarity: rarityOf(b) };
  // A secret one keeps to itself even what it looks like.
  if (b.secret) return { ...badge, secret: true };
  const progress = b.when ? condProgress(b.when, s).parts.map(shown) : [];
  return {
    ...badge,
    ...lookOf(b, pack),
    condition: byHandText(b.when, !!b.people),
    ...(progress.length ? { progress } : {}),
  };
}

export function evaluateProfile(s: Stats, pack: RulePack, ctx: ProfileContext = {}): ProfileResult {
  const running = <T extends { years?: Years }>(list: T[]) => list.filter((r) => inYears(r.years, ctx.year));
  // Those whose minimum is met, and those without one. If that leaves nobody, the minimums are set aside.
  const archetypes = running(pack.archetypes);
  const eligible = archetypes.filter((a) => !a.when || evalCond(a.when, s) === true);
  const scored = (eligible.length ? eligible : archetypes.length ? archetypes : pack.archetypes)
    .map((a) => ({ a, v: archetypeScore(a, s) }))
    .filter((x): x is { a: ArchetypeRule; v: number } => x.v !== null && s['volume.commits'] > 0)
    .sort((x, y) => y.v - x.v);
  const custom: ProfileResult['custom'] = {};
  const note = (r: { id: string; name?: Label; description?: Label }) => {
    if (r.name || r.description) custom[r.id] = { name: r.name, description: r.description };
  };
  const images: Record<string, string> = {};
  const use = (id: string | undefined) => {
    const uri = imageOf(id, pack);
    if (uri) images[id as string] = uri;
  };
  const best = scored[0]?.a;
  const picture = best && imageOf(best.image, pack) ? best.image : undefined;
  const archetype = best
    ? {
        id: best.id,
        score: Math.round(scored[0]!.v * 100) / 100,
        second: scored[1]?.a.id ?? null,
        emblem: best.emblem,
        color: best.color,
        ...(picture ? { image: picture } : {}),
      }
    : null;
  if (best) {
    note(best);
    use(picture);
  }
  let modifier: string | null = null;
  for (const m of running(pack.modifiers)) {
    if (evalCond(m.when, s) === true) {
      modifier = m.id;
      note(m);
      break;
    }
  }
  const badges: ProfileResult['badges'] = [];
  const close: { id: string; ratio: number }[] = [];
  const locked: LockedBadge[] = [];
  for (const b of running(pack.badges)) {
    const byHand = Array.isArray(b.people);
    const granted = byHand && ctx.personId !== undefined && b.people!.includes(ctx.personId);
    // Without the data of the condition (null) nothing can be said about the badge: it is left out, unless a hand grants it.
    const r = granted ? true : b.when ? evalCond(b.when, s) : byHand ? false : null;
    if (r === true) {
      const look = lookOf(b, pack);
      badges.push({ id: b.id, icon: b.icon ?? 'star', rarity: rarityOf(b), ...look });
      note(b);
      use(look.image);
    } else if (r === false) {
      const l = lockedBadge(b, s, pack);
      locked.push(l);
      if (b.secret) continue;
      note(b);
      use(l.image);
      // Almost earned: it has measurable progress (it is not a calendar one) and has already covered much of the threshold.
      const p = b.when ? condProgress(b.when, s) : null;
      if (p && p.known && p.parts.length && p.ratio >= NEAR_MIN_RATIO) close.push({ id: b.id, ratio: p.ratio });
    }
  }
  close.sort((a, b) => b.ratio - a.ratio);
  const top = close.slice(0, NEAR_MAX);
  const nearProgress: Record<string, number> = {};
  for (const e of top) nearProgress[e.id] = Math.min(0.99, Math.round(e.ratio * 100) / 100);
  return {
    archetype,
    modifier,
    badges,
    near: top.map((e) => e.id),
    nearProgress,
    custom,
    locked,
    ...(Object.keys(images).length ? { images } : {}),
  };
}

/** Automatic rarity from how many people of the population earn the badge. */
export function autoRarity(winners: number, population: number): Rarity {
  if (!population) return 1;
  const p = winners / population;
  return p < 0.1 ? 3 : p < 0.25 ? 2 : p < 0.5 ? 1 : 0;
}
