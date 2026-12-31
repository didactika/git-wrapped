import {
  CONDITION_TEXTS,
  DEFAULT_PACK,
  condProgress,
  describeCond,
  partRatio,
  type BadgeRule,
  type CondPart,
  type EarnedBadge,
  type LockedBadge,
  type MetricId,
} from '@git-wrapped/core';
import { moduleBadges } from '../../../app/modules';
import { imageOf } from '../../../features/badges/medal';
import { label, type Ctx } from '../../shared/ctx';
import { chips, keyOf, progress, ranking, text, type DetailView, type Part } from '../model';

const METRIC_KEY = (id: MetricId) => `d.metric.${id}`;
function partRows(x: Ctx, parts: CondPart[]): Part[] {
  // The words of the condition, so that a row reads as its sentence does.
  const words = CONDITION_TEXTS[x.locale.startsWith('es') ? 'es' : 'en'];
  const target = (p: CondPart) =>
    `${words[`adm.op.${p.op}`]} ${x.n(p.target)}${p.op === 'between' ? ` ${words['adm.ed.andJoin']} ${x.n(p.targetMax ?? p.target)}` : ''}`;
  // Not every metric has a shorter name for the story; the administration names them all.
  const name = (id: MetricId) =>
    [METRIC_KEY(id), `adm.metric.${id}`].map((k) => ({ k, v: x.t(k) })).find((e) => e.v !== e.k)?.v ?? id;
  return parts.map((p) => ({ label: name(p.id), value: x.d(p.value), target: target(p), met: p.met }));
}

const ruleOf = (id: string): BadgeRule | undefined =>
  DEFAULT_PACK.badges.find((b) => b.id === id) ?? moduleBadges().find((b) => b.id === id);

/** The look the rule chose, for the medal of the header. */
function lookOf(x: Ctx, earned: EarnedBadge | undefined, locked: LockedBadge | undefined): Pick<DetailView, 'look'> {
  const b = earned ?? locked;
  const image = imageOf(x.b.profile.images, b?.image);
  if (!b || (!b.shape && !b.color && !image)) return {};
  return {
    look: {
      ...(b.shape ? { shape: b.shape } : {}),
      ...(b.color ? { color: b.color } : {}),
      ...(image ? { image } : {}),
      ...(earned ? {} : { locked: true }),
    },
  };
}

export function badgeView(x: Ctx, id: string): DetailView | null {
  const earned = x.b.profile.badges.find((e) => e.id === id);
  const rule = ruleOf(id);
  const locked = x.b.profile.locked?.find((e) => e.id === id);
  // A secret one says that it is secret, and nothing that comes from its identifier or its rule.
  if (locked?.secret)
    return {
      key: keyOf('badge', id),
      kicker: x.t('d.kicker.badge'),
      title: x.t('d.badge.secret'),
      subtitle: x.t('d.badge.locked'),
      icon: 'key',
      blocks: [chips([{ label: x.t('rarity.' + locked.rarity), on: false }])],
    };
  const known = !!earned || x.b.profile.near.includes(id) || !!rule || !!locked;
  if (!known) return null;
  const name = label(x, 'badge.' + id, id);
  const desc = label(x, 'badge.' + id + '.rule', id, 'description');
  const rarity = earned?.rarity ?? (rule && rule.rarity !== 'auto' ? rule.rarity : 1);
  // What the build computed about a badge not earned wins: it also covers the rules only this instance has.
  const own = locked?.progress?.length
    ? { ratio: Math.min(0.99, ...locked.progress.map(partRatio)), parts: locked.progress, known: true }
    : null;
  // The rule the web carries only speaks for the badge if the build did not say something else: an instance may have changed it.
  const same = !!rule?.when && (!locked?.condition || describeCond(rule.when, 'en') === locked.condition.en);
  const pr = own ?? (rule?.when && same ? condProgress(rule.when, x.s) : null);
  const words = locked?.condition?.[x.locale.startsWith('es') ? 'es' : 'en'];
  const blocks: DetailView['blocks'] = [];
  if (desc && desc !== id) blocks.push(text(desc));
  else if (words) blocks.push(text(words));
  blocks.push(
    chips([{ label: x.t('rarity.' + rarity), on: false }, ...(rule?.secret ? [{ label: x.t('d.badge.secret') }] : [])]),
  );
  if (pr && pr.parts.length)
    blocks.push(
      progress(
        earned ? 1 : pr.ratio,
        earned ? x.t('d.badge.done') : x.t('d.badge.pct', { n: Math.round(pr.ratio * 100) }),
        partRows(x, pr.parts),
        x.t('d.badge.progress'),
      ),
    );
  else if (pr && !earned && !pr.known) blocks.push(text(x.t('d.badge.calendar')));
  // A rule the site does not carry (the instance's own) still says why: the build wrote its condition.
  if (!earned && !pr && words && desc && desc !== id) blocks.push(text(words));
  // Other badges within reach: those the core computes (`profile.near`), without repeating the one being seen.
  const prog = x.b.profile.nearProgress ?? {};
  const near = (x.b.profile.near ?? []).filter((n) => n !== id && prog[n] !== undefined);
  if (near.length)
    blocks.push(
      ranking(
        near.map((n) => ({
          label: label(x, 'badge.' + n, n),
          value: `${Math.round((prog[n] as number) * 100)} %`,
          share: prog[n] as number,
        })),
        x.t('d.badge.near'),
      ),
    );
  const mine = x.b.profile.badges.filter((e) => e.id !== id);
  if (mine.length)
    blocks.push(
      chips(
        mine.map((e) => ({ label: label(x, 'badge.' + e.id, e.id) })),
        x.t('d.badge.others'),
      ),
    );
  return {
    key: keyOf('badge', id),
    kicker: x.t('d.kicker.badge'),
    title: name,
    subtitle: x.t(earned ? 'd.badge.earned' : 'd.badge.locked'),
    icon: earned?.icon ?? locked?.icon ?? rule?.icon ?? 'key',
    blocks,
    ...lookOf(x, earned, locked),
  };
}
