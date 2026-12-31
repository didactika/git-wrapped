import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import type { WrappedBundle } from '@git-wrapped/core';
import { useApp } from '../../../app/ctx';
import { allRepos, type YearSummary } from '../../../data/aggregate';
import { Calendar } from './Calendar';
import { Collab, Languages, Repos, Rhythm, YearBars, YearOverYear } from './Cards';
import { DetailColumn, DetailDrawer, useDetailModel } from './Detail';
import { Drawer } from './Drawer';
import { Filters } from './Filters';
import { Kpis } from './Kpis';
import { Timeline } from './Timeline';
import { buildDays, ord, rangeStats } from '../model/data';
import { useMedia } from '../lib/hooks';
import { JIcon } from './icons';
import { Icon } from '../../../ui/icons';
import type { Pin } from '../model/model.types';
import type { Win } from '../lib/brush.types';
import { fmtRange } from '../lib/time';
import { YEARS_AT_ONCE, startYears, yearsText } from '../model/years';

/** The explorer: filters on the side, the figures and charts in a grid, and the detail of what is pinned. Everything the charts show comes from the same days, so a stretch selected in one chart lights up in the others. */
export function Explorer({ list, bundles }: { list: YearSummary[]; bundles: Record<string, WrappedBundle> }) {
  const { t, locale } = useApp();
  const side = useMedia('(min-width: 1100px)');
  const col3 = useMedia('(min-width: 1360px)');
  const mid = useMedia('(min-width: 760px)');
  const [years, setYears] = useState<ReadonlySet<string>>(() => startYears(list));
  const [repos, setRepos] = useState<ReadonlySet<string>>(new Set());
  const [sel, setSel] = useState<Win | null>(null);
  const [pin, setPin] = useState<Pin | null>(null);
  const [sheet, setSheet] = useState(false);
  const yearsKey = useMemo(() => [...years].sort().join(','), [years]);
  const ds = useMemo(() => buildDays(list, years), [list, years]);
  const defWin: Win = useMemo(() => {
    const ys = list.filter((y) => years.has(y.key));
    return { a: Math.min(...ys.map((y) => ord(y.start))), b: Math.max(...ys.map((y) => ord(y.end))) + 1 };
  }, [list, years]);
  const range: Win = sel ?? defWin;
  const stats = useMemo(() => rangeStats(ds, range.a, range.b - 1), [ds, range.a, range.b]);
  const repoList = useMemo(() => allRepos(list).slice(0, 12), [list]);
  const start = startYears(list);
  const dirty = years.size !== start.size || [...start].some((k) => !years.has(k)) || repos.size > 0 || !!sel;
  const ctx = { list, years, ds, bundles, sel, stats };
  const model = useDetailModel(pin, ctx);
  const onPin = useCallback((p: Pin | null) => setPin(p), []);
  const onSel = useCallback((w: Win | null) => setSel(w), []);

  // A change of years drops a selection or a pin that no longer applies.
  useEffect(() => {
    setSel(null);
    setPin(null);
  }, [yearsKey]);
  const reset = () => {
    setYears(startYears(list));
    setRepos(new Set());
    setSel(null);
    setPin(null);
  };

  const scope = sel ? fmtRange(sel.a, sel.b - 1, locale) : t('jx.scope.years');
  const closeDetail = () => {
    setPin(null);
  };
  const showColumn = col3 && !!model;
  const showDrawer = !col3 && !!pin && !!model;

  const filters = (
    <Filters
      list={list}
      years={years}
      onYears={setYears}
      repoList={repoList}
      repos={repos}
      onRepos={setRepos}
      onReset={reset}
      dirty={dirty}
    />
  );
  const common = { list, years, pin, onPin };
  return (
    <div class={`jx-shell${side ? ' has-side' : ''}${showColumn ? ' has-detail' : ''}`}>
      {side ? (
        <aside class="jx-side" aria-label={t('jx.f.title')}>
          {filters}
        </aside>
      ) : (
        <div class="jx-toolbar">
          {list.length > 1 && list.length <= YEARS_AT_ONCE && (
            <ul class="jx-yearchips" role="group" aria-label={t('journey.years')}>
              {[...list].reverse().map((y) => (
                <li key={y.key}>
                  <button
                    type="button"
                    class="chip"
                    aria-pressed={years.has(y.key)}
                    onClick={() => {
                      const n = new Set(years);
                      if (n.has(y.key)) {
                        if (n.size > 1) n.delete(y.key);
                      } else n.add(y.key);
                      setYears(n);
                    }}
                  >
                    {y.year}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {/* Too many for a row of chips: one button says which are chosen and opens the filters. */}
          {list.length > YEARS_AT_ONCE && (
            <button
              type="button"
              class="btn btn-outline btn-sm jx-yearsbtn"
              onClick={() => setSheet(true)}
              aria-haspopup="dialog"
            >
              <Icon name="calendar" size={16} />
              <span>
                {t('journey.years')}
                {': '}
                {yearsText(list, years) ?? t('jx.f.yearsOf', { n: years.size, total: list.length })}
              </span>
            </button>
          )}
          <button
            type="button"
            class="btn btn-outline btn-sm jx-filterbtn"
            onClick={() => setSheet(true)}
            aria-haspopup="dialog"
          >
            <JIcon name="filter" size={16} />
            {t('jx.f.title')}
            {repos.size > 0 && <span class="badge badge-primary">{repos.size}</span>}
          </button>
        </div>
      )}
      <div class="jx-main">
        <Kpis list={list} years={years} ds={ds} range={range} stats={stats} ranged={!!sel} />
        <Timeline
          asOf={list.find((y) => y.until)?.until}
          ds={ds}
          defWin={defWin}
          yearsKey={yearsKey}
          sel={sel}
          onSel={onSel}
          pin={pin}
          onPin={onPin}
        />
        <Calendar list={list} years={years} sel={sel} pin={pin} onPin={onPin} />
        <div class="jx-grid">
          {list.length > 1 && (
            <>
              <YearOverYear {...common} />
              <YearBars {...common} />
            </>
          )}
          <div class="jx-span2">
            <Languages {...common} />
          </div>
          <div class="jx-span2">
            <Rhythm {...common} weekdays={stats.weekdays} scope={scope} />
          </div>
          {list.some((y) => y.reviewsGiven !== null || y.network) && (
            <div class="jx-span2">
              <Collab {...common} />
            </div>
          )}
          <div class="jx-span2">
            <Repos {...common} repos={repos} />
          </div>
        </div>
        <p class="muted small jx-foot">{t('jx.foot', { n: years.size })}</p>
      </div>
      {showColumn && model && (
        <DetailColumn
          m={model}
          onPin={onPin}
          onClose={() => {
            setPin(null);
            setSel(null);
          }}
        />
      )}
      {showDrawer && model && (
        <DetailDrawer m={model} onPin={onPin} onClose={closeDetail} side={mid ? 'right' : 'bottom'} />
      )}
      {sheet && !side && (
        <Drawer title={t('jx.f.title')} side="bottom" onClose={() => setSheet(false)}>
          {filters}
        </Drawer>
      )}
    </div>
  );
}
export type { ComponentChildren };
