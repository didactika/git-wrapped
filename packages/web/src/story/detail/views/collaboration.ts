import type { Ctx } from '../../shared/ctx';
import { keyOf, metrics, ranking, ring, type DetailView, type Metric } from '../model';
import { round1, pctOf } from './common';

export function personView(x: Ctx, login: string): DetailView | null {
  const net = x.s['collab.network'] ?? [];
  const i = net.findIndex((n) => n.login === login);
  if (i < 0) return null;
  const n = net[i] as (typeof net)[number];
  const total = net.reduce((t, v) => t + v.count, 0);
  const max = Math.max(...net.map((v) => v.count), 1);
  return {
    key: keyOf('person', login),
    kicker: x.t('d.kicker.person'),
    title: login,
    icon: 'spark',
    blocks: [
      metrics(
        { label: x.t('d.person.shared'), value: n.count },
        { label: x.t('d.day.rank'), value: i + 1, prefix: '#', note: x.t('d.person.ofPeople', { n: net.length }) },
      ),
      ring(n.count / Math.max(1, total), `${x.d(pctOf(n.count, total))} %`, x.t('d.person.ofAll')),
      ranking(
        net.slice(0, 8).map((v, k) => ({
          label: v.login,
          value: x.n(v.count),
          share: v.count / max,
          current: v.login === login,
          lead: String(k + 1),
        })),
        x.t('d.person.all'),
      ),
    ],
  };
}

/** Beyond reviews: pull requests, merge rate and issues (what the screen does not show). */
export function reviewsView(x: Ctx): DetailView | null {
  const { s } = x;
  const g = s['collab.reviewsGiven'];
  const r = s['collab.reviewsReceived'];
  if (g === null || r === null || g + r <= 0) return null;
  const opened = s['collab.prsOpened'];
  const merged = s['collab.prsMerged'];
  // The merge rate is of those opened in the period; "merged" counts by merge date and may exceed "opened".
  const ofOpened = s['collab.prsOpenedMerged'] ?? merged;
  const io = s['collab.issuesOpened'];
  const ic = s['collab.issuesClosed'];
  const items: Metric[] = [
    ...(opened !== null ? [{ label: x.t('d.reviews.opened'), value: opened }] : []),
    ...(merged !== null ? [{ label: x.t('d.reviews.merged'), value: merged }] : []),
    ...(opened
      ? [{ label: x.t('d.reviews.perPr'), value: round1(g / opened), decimals: 1, note: x.t('d.reviews.perPrNote') }]
      : []),
    ...(io !== null ? [{ label: x.t('d.reviews.issuesOpened'), value: io }] : []),
    ...(ic !== null ? [{ label: x.t('d.reviews.issuesClosed'), value: ic }] : []),
  ];
  const blocks: DetailView['blocks'] = [
    ...(items.length ? [metrics(...items.slice(0, 4))] : []),
    ...(opened && ofOpened !== null
      ? [ring(ofOpened / opened, `${Math.round((ofOpened / opened) * 100)} %`, x.t('d.reviews.mergeRate'))]
      : []),
    ring(g / Math.max(1, g + r), `${Math.round((g / Math.max(1, g + r)) * 100)} %`, x.t('d.reviews.givenShare')),
  ];
  return { key: 'reviews', kicker: x.t('s.reviews.k'), title: x.t('d.reviews.title'), icon: 'check', blocks };
}
