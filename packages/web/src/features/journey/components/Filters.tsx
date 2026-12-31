import { useApp } from '../../../app/ctx';
import { numberFmt } from '../../admin/shared/format';
import type { YearSummary } from '../../../data/aggregate';
import { seriesColor } from './parts';
import { cx } from '../../../utils/cx';
import { YEARS_AT_ONCE } from '../model/years';

export interface FilterProps {
  list: YearSummary[];
  years: ReadonlySet<string>;
  onYears: (s: Set<string>) => void;
  repoList: { name: string; commits: number }[];
  repos: ReadonlySet<string>;
  onRepos: (s: Set<string>) => void;
  onReset: () => void;
  dirty: boolean;
}

/** The year and repository filters. Real checkboxes: the keyboard, the screen readers and the touch targets come with them. */
export function Filters(p: FilterProps) {
  const { t, locale } = useApp();
  const nf = numberFmt(locale);
  const maxC = Math.max(1, ...p.list.map((y) => y.commits));
  const flip = (s: ReadonlySet<string>, k: string, min: number): Set<string> => {
    const n = new Set(s);
    if (n.has(k)) {
      if (n.size > min) n.delete(k);
    } else n.add(k);
    return n;
  };
  const all = p.years.size === p.list.length;
  return (
    <div class="jx-filters">
      {p.list.length > 1 && (
        <fieldset class="jx-fset">
          <legend>{t('journey.years')}</legend>
          <ul class={cx('jx-checks', p.list.length > YEARS_AT_ONCE && 'is-many')}>
            {p.list
              .map((y, i) => ({ y, i }))
              .reverse()
              .map(({ y, i }) => (
                <li key={y.key}>
                  <label class="jx-check">
                    <input
                      type="checkbox"
                      checked={p.years.has(y.key)}
                      onChange={() => p.onYears(flip(p.years, y.key, 1))}
                    />
                    <span class="jx-check-body">
                      <i class="jx-check-dot" style={{ '--c': seriesColor(i) }} aria-hidden="true" />
                      <span class="jx-check-name">{y.year}</span>
                      <span class="jx-check-count">{nf.format(y.commits)}</span>
                      <span class="jx-check-bar" aria-hidden="true">
                        <i style={{ width: `${(y.commits / maxC) * 100}%`, '--c': seriesColor(i) }} />
                      </span>
                    </span>
                  </label>
                </li>
              ))}
          </ul>
          <div class="jx-fset-actions">
            <button
              type="button"
              class="btn btn-link btn-sm"
              disabled={all}
              onClick={() => p.onYears(new Set(p.list.map((y) => y.key)))}
            >
              {t('jx.f.all')}
            </button>
            <button
              type="button"
              class="btn btn-link btn-sm"
              disabled={p.years.size === 1 && p.years.has((p.list[p.list.length - 1] as YearSummary).key)}
              onClick={() => p.onYears(new Set([(p.list[p.list.length - 1] as YearSummary).key]))}
            >
              {t('jx.f.latest')}
            </button>
          </div>
        </fieldset>
      )}
      {p.repoList.length > 0 && (
        <fieldset class="jx-fset">
          <legend>{t('journey.repos')}</legend>
          <p class="jx-fset-hint">{t('jx.f.reposHint')}</p>
          <ul class="jx-checks is-repos">
            {p.repoList.map((r) => (
              <li key={r.name}>
                <label class="jx-check">
                  <input
                    type="checkbox"
                    checked={p.repos.has(r.name)}
                    onChange={() => p.onRepos(flip(p.repos, r.name, 0))}
                  />
                  <span class="jx-check-body">
                    <span class="jx-check-name" title={r.name}>
                      {r.name}
                    </span>
                    <span class="jx-check-count">{nf.format(r.commits)}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      <button type="button" class={cx('btn btn-outline btn-sm jx-reset')} disabled={!p.dirty} onClick={p.onReset}>
        {t('ui.reset')}
      </button>
    </div>
  );
}
