import type { ArchetypeDraft } from './rules';
import { spread } from './rule-help';
import type { Person } from './rule-help.types';
import { useApp } from '../../../app/ctx';
import { numberFmt } from '../shared/format';
import { Button, Switch } from '../../../ui/kit';
import { MetricPick } from './Condition';
import { Block, metricName, useT } from './kit';

/** What an archetype values: each measure with its weight, and the share of the total that weight is. */
export function Weights({
  d,
  people,
  set,
}: {
  d: ArchetypeDraft;
  people: readonly Person[] | null;
  set: (d: ArchetypeDraft) => void;
}) {
  const t = useT();
  const { locale } = useApp();
  const nf = numberFmt(locale);
  const total = d.score.reduce((n, s) => n + Math.max(0, Number(s.weight) || 0), 0);
  // A rule written by hand may weigh more than the sliders usually go.
  const top = Math.max(5, Math.ceil(Math.max(0, ...d.score.map((s) => Number(s.weight) || 0))));
  const at = (i: number, p: Partial<ArchetypeDraft['score'][number]>) =>
    set({ ...d, score: d.score.map((s, k) => (k === i ? { ...s, ...p } : s)) });
  return (
    <Block title={t('adm.rule.score')} hint={t('adm.rule.scoreHint')}>
      <div class="conds">
        {d.score.map((s, i) => {
          const share = total ? Math.round((Math.max(0, Number(s.weight) || 0) / total) * 100) : 0;
          const range = people ? spread(s.metric, people) : null;
          return (
            <div class="cond-row weight-row" key={i}>
              <div class="cond-top">
                <MetricPick value={s.metric} onPick={(metric) => at(i, { metric })} />
                <Button
                  round
                  size="sm"
                  variant="link"
                  icon="trash"
                  label={t('adm.cond.remove')}
                  disabled={d.score.length < 2}
                  onClick={() => set({ ...d, score: d.score.filter((_, k) => k !== i) })}
                  class="cond-del"
                />
              </div>
              <label class="range-field">
                <span class="sr">
                  {t('adm.rule.weight')}: {metricName(t, s.metric)}
                </span>
                <input
                  type="range"
                  min="0.1"
                  max={top}
                  step="0.1"
                  value={Number(s.weight) || 0.1}
                  aria-valuetext={`${nf.format(Number(s.weight))} · ${share} %`}
                  onInput={(e) => at(i, { weight: (e.target as HTMLInputElement).value })}
                />
                <output class="weight-share">{share} %</output>
              </label>
              <Switch label={t('adm.rule.invert')} checked={s.invert} onChange={(invert) => at(i, { invert })} />
              {range && (
                <p class="form-hint">
                  {t('adm.ed.spread', {
                    low: nf.format(range.low),
                    mid: nf.format(range.mid),
                    high: nf.format(range.high),
                  })}
                </p>
              )}
            </div>
          );
        })}
        <div class="cond-add">
          <Button
            size="sm"
            variant="outline"
            icon="plus"
            onClick={() => set({ ...d, score: [...d.score, { metric: 'commits', weight: '1', invert: false }] })}
          >
            {t('adm.cond.addMetric')}
          </Button>
        </div>
      </div>
    </Block>
  );
}
