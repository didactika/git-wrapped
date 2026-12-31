import { dayLabel, dayLong, monthLong, monthName, periodMonths, type Ctx } from '../../shared/ctx';
import { keyOf, list, metrics, ranking, ring, series, text, langTone, type DetailView, type Row } from '../model';
import { round1, pctOf } from './common';

export function langView(x: Ctx, name: string): DetailView | null {
  const langs = x.s['code.languages'];
  const i = langs.findIndex((l) => l.name === name);
  if (i < 0) return null;
  const l = langs[i] as (typeof langs)[number];
  const max = Math.max(...langs.map((v) => v.lines), 1);
  const top = langs[0] as (typeof langs)[number];
  const det = x.s['code.langDetail']?.[name];
  const blocks: DetailView['blocks'] = [
    metrics(
      { label: x.t('d.lang.lines'), value: l.lines },
      { label: x.t('d.day.rank'), value: i + 1, prefix: '#', note: x.t('d.lang.ofLangs', { n: langs.length }) },
      ...(i > 0 && l.lines > 0
        ? [
            {
              label: x.t('d.lang.vsTop', { name: top.name }),
              value: pctOf(l.lines, top.lines),
              decimals: 1,
              suffix: ' %',
            },
          ]
        : []),
    ),
  ];
  if (det) {
    // Evolution by month and repositories where it was written; each repository opens its own detail.
    const months = periodMonths(x.b);
    const by = new Map(det.monthly.map((m) => [m.month, m.lines]));
    const active = months.filter((m) => (by.get(m) ?? 0) > 0).length;
    if (active > 0)
      blocks.push(ring(active / months.length, `${active} / ${months.length}`, x.t('d.lang.monthsActive')));
    if (months.filter((m) => (by.get(m) ?? 0) > 0).length > 1)
      blocks.push(
        series(
          months.map((m) => ({
            label: monthName(x.locale, m).slice(0, 3),
            value: by.get(m) ?? 0,
            text: `${monthLong(x.locale, m)} · ${x.t('d.lang.linesN', { n: x.n(by.get(m) ?? 0) })}`,
          })),
          x.t('d.lang.byMonth'),
        ),
      );
    const rmax = Math.max(1, ...det.repos.map((r) => r.lines));
    const known = new Set(x.s['code.repos'].map((r) => r.name));
    if (det.repos.length)
      blocks.push(
        ranking(
          det.repos.map((r, k) => ({
            label: r.name,
            value: x.t('d.lang.linesN', { n: x.n(r.lines) }),
            sub: `${x.d(pctOf(r.lines, l.lines))} %`,
            share: r.lines / rmax,
            to: known.has(r.name) ? keyOf('repo', r.name) : undefined,
            lead: String(k + 1),
          })),
          x.t('d.lang.repos'),
        ),
      );
  } else {
    // Without the split by repository (earlier bundles): how it compares with the nearby languages, with no links between languages.
    blocks.push(
      ranking(
        langs.slice(0, 8).map((v, k) => ({
          label: v.name,
          value: x.t('d.lang.linesN', { n: x.n(v.lines) }),
          share: v.lines / max,
          current: v.name === name,
          lead: String(k + 1),
        })),
        x.t('d.lang.all'),
      ),
    );
  }
  if (x.s['code.languagesEstimated']) blocks.push(text(x.t('s.languages.estimated')));
  return {
    key: keyOf('lang', name),
    kicker: x.t('d.kicker.lang'),
    title: l.name,
    icon: 'triple',
    tone: langTone(i),
    blocks,
  };
}

export function otherLangsView(x: Ctx): DetailView | null {
  const rest = x.s['code.languages'].slice(5);
  if (!rest.length) return null;
  const max = Math.max(...rest.map((v) => v.lines), 1);
  const sum = rest.reduce((t, v) => t + v.lines, 0);
  const first = rest[0] as (typeof rest)[number];
  return {
    key: 'langs:other',
    kicker: x.t('d.kicker.lang'),
    title: x.t('s.languages.other'),
    icon: 'triple',
    tone: 'slate',
    blocks: [
      metrics({ label: x.t('d.lang.lines'), value: sum }, { label: x.t('d.other.count'), value: rest.length }),
      ring(
        first.lines / Math.max(1, sum),
        `${x.d(pctOf(first.lines, sum))} %`,
        x.t('d.other.top', { name: first.name }),
      ),
      ranking(
        rest.slice(0, 10).map((v, k) => ({
          label: v.name,
          value: `${x.d(v.pct)} %`,
          sub: x.t('d.lang.linesN', { n: x.n(v.lines) }),
          share: v.lines / max,
          to: keyOf('lang', v.name),
          lead: String(k + 6),
        })),
      ),
    ],
  };
}

export function repoView(x: Ctx, name: string): DetailView | null {
  const repos = x.s['code.repos'];
  const i = repos.findIndex((r) => r.name === name);
  if (i < 0) return null;
  const r = repos[i] as (typeof repos)[number];
  const total = x.s['volume.commits'];
  const amax = Math.max(...repos.map((v) => v.additions), 1);
  const big = x.s['code.biggest'];
  const rows: Row[] = [];
  const ld = x.s['code.langDetail'];
  const inRepo = ld
    ? Object.entries(ld)
        .map(([lang, d]) => ({ lang, lines: d.repos.find((q) => q.name === name)?.lines ?? 0 }))
        .filter((v) => v.lines > 0)
        .sort((a, b) => b.lines - a.lines)
    : [];
  const imax = Math.max(1, ...inRepo.map((v) => v.lines));
  if (big && big.repo === name)
    rows.push({
      label: big.message,
      sub: `${dayLabel(x.locale, big.date)} · +${x.n(big.additions)} −${x.n(big.deletions)}`,
    });
  return {
    key: keyOf('repo', name),
    kicker: x.t('d.kicker.repo'),
    title: r.name,
    icon: 'tag',
    blocks: [
      metrics(
        { label: x.t('d.repo.added'), value: r.additions, prefix: '+' },
        {
          label: x.t('d.repo.avg'),
          value: r.commits ? Math.round(r.additions / r.commits) : 0,
          note: x.t('d.repo.perCommit'),
        },
        { label: x.t('d.day.rank'), value: i + 1, prefix: '#', note: x.t('d.repo.ofRepos', { n: repos.length }) },
      ),
      ring(r.commits / Math.max(1, total), `${x.d(pctOf(r.commits, total))} %`, x.t('d.repo.ofCommits')),
      ...(inRepo.length
        ? [
            ranking(
              inRepo.map((v, k) => ({
                label: v.lang,
                value: x.t('d.lang.linesN', { n: x.n(v.lines) }),
                share: v.lines / imax,
                lead: String(k + 1),
              })),
              x.t('d.repo.langs'),
            ),
          ]
        : []),
      ranking(
        repos.slice(0, 8).map((v, k) => ({
          label: v.name,
          value: `+${x.n(v.additions)}`,
          share: v.additions / amax,
          current: v.name === name,
          lead: String(k + 1),
        })),
        x.t('d.lines.byRepo'),
      ),
      ...(rows.length ? [list(rows, x.t('d.repo.biggest'))] : []),
    ],
  };
}

/** The biggest commit: what the screen does not say (deletions, size against their average, share of the whole period). */
export function commitView(x: Ctx): DetailView | null {
  const g = x.s['code.biggest'];
  if (!g) return null;
  const size = g.additions + g.deletions;
  const periodLines = x.s['volume.additions'] + x.s['volume.deletions'];
  const avg = x.s['code.avgLines'];
  const rows: Row[] = [
    {
      label: g.repo,
      sub: x.t('d.kicker.repo'),
      to: x.s['code.repos'].some((r) => r.name === g.repo) ? keyOf('repo', g.repo) : undefined,
    },
  ];
  if ((x.s['calendar.days'][g.date.slice(0, 10)] ?? 0) > 0)
    rows.push({
      label: dayLong(x.locale, g.date.slice(0, 10)),
      sub: x.t('d.kicker.day'),
      to: keyOf('day', g.date.slice(0, 10)),
    });
  return {
    key: 'commit:biggest',
    kicker: x.t('d.kicker.commit'),
    title: g.message,
    subtitle: `${g.sha.slice(0, 8)} · ${dayLabel(x.locale, g.date)}`,
    icon: 'bolt',
    blocks: [
      metrics(
        ...(avg > 0 ? [{ label: x.t('d.commit.vsAvg'), value: round1(size / avg), decimals: 1, prefix: '×' }] : []),
        { label: x.t('d.commit.ofPeriod'), value: pctOf(size, periodLines), decimals: 1, suffix: ' %' },
      ),
      ring(
        g.additions / Math.max(1, size),
        `${Math.round((g.additions / Math.max(1, size)) * 100)} %`,
        x.t('d.commit.added'),
      ),
      list(rows, x.t('d.commit.where')),
    ],
  };
}

/** The lines, inside: how much is deleted per hundred written, the typical size of a change and where most was written. */
export function linesView(x: Ctx): DetailView | null {
  const { s } = x;
  const a = s['volume.additions'];
  const d = s['volume.deletions'];
  if (a + d <= 0) return null;
  const repos = [...s['code.repos']].sort((p, q) => q.additions - p.additions).slice(0, 6);
  const max = Math.max(1, ...repos.map((r) => r.additions));
  const big = s['code.biggest'];
  return {
    key: 'lines',
    kicker: x.t('slide.lines'),
    title: x.t('d.lines.title'),
    icon: 'eraser',
    blocks: [
      metrics(
        { label: x.t('d.lines.avg'), value: s['code.avgLines'], note: x.t('d.repo.perCommit') },
        { label: x.t('d.lines.files'), value: s['volume.files'] },
        ...(s['volume.commits']
          ? [
              {
                label: x.t('d.lines.netPer'),
                value: round1(s['volume.net'] / s['volume.commits']),
                decimals: 1,
                prefix: s['volume.net'] >= 0 ? '+' : '',
                note: x.t('d.repo.perCommit'),
              },
            ]
          : []),
      ),
      ring(Math.min(1, d / Math.max(1, a)), `${Math.round((d / Math.max(1, a)) * 100)}`, x.t('d.lines.ratio')),
      ranking(
        repos.map((r, k) => ({
          label: r.name,
          value: `+${x.n(r.additions)}`,
          share: r.additions / max,
          to: keyOf('repo', r.name),
          lead: String(k + 1),
        })),
        x.t('d.lines.byRepo'),
      ),
      ...(big
        ? [
            list(
              [{ label: big.message, sub: `${big.repo} · ${dayLabel(x.locale, big.date)}`, to: 'commit:biggest' }],
              x.t('d.repo.biggest'),
            ),
          ]
        : []),
    ],
  };
}
