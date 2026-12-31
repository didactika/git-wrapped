import { TRIVIA_IDS, WEEKDAYS, describeCond } from '@git-wrapped/core';
import { draftToCond, leafProblem, metricIds, type CondDraft, type Group, type Item, type Leaf, type LeafType } from '../../../admin/rules';
import { METRIC_GROUPS, condLang, metricGroup, spread, type Person } from '../../../admin/rule-help';
import { useApp } from '../../../ctx';
import { numberFmt } from '../format';
import { Combo } from '../../../ui/combo';
import { Alert, Button, Segmented } from '../../../ui/kit';
import { stringify } from 'yaml';
import { metricName, useT, type T } from './kit';

export const newLeaf = (type: LeafType): Leaf => (
  type === 'metric' ? { type, metric: 'commits', op: 'gte', value: '10' }
  : type === 'trivia' ? { type, trivia: 'sunday' }
  : type === 'weekday' ? { type, weekday: 'fri' }
  : type === 'date' ? { type, date: '01-01' }
  : { type, from: '6', to: '9' });

/** The metrics grouped, each one under the name of its group. */
export function metricOptions(t: T) {
  const ids = metricIds();
  return METRIC_GROUPS.flatMap((g) => ids.filter((m) => metricGroup(m) === g).map((m) => ({ value: m, label: metricName(t, m), group: t(`adm.ed.group.${g}`) })));
}
export function MetricPick({ value, onPick }: { value: string; onPick: (v: string) => void }) {
  const t = useT();
  return <Combo label={`${t('admin.studio.metric')}: ${metricName(t, value)}`} options={metricOptions(t)} value={value} onPick={onPick} searchLabel={t('adm.ed.metricSearch')} emptyLabel={t('adm.ed.nothing')}>{metricName(t, value)}</Combo>;
}

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const pad = (n: number) => String(n).padStart(2, '0');

function Row({ leaf, people, onChange, onRemove, error }: { leaf: Leaf; people: readonly Person[] | null; onChange: (l: Leaf) => void; onRemove?: () => void; error: boolean }) {
  const t = useT(); const { locale } = useApp(); const nf = numberFmt(locale);
  const problem = error ? leafProblem(leaf) : null;
  const kinds: LeafType[] = ['metric', 'weekday', 'date', 'hours', 'trivia'];
  const range = leaf.type === 'metric' && people ? spread(leaf.metric, people) : null;
  const select = (label: string, value: string, onPick: (v: string) => void, options: { value: string; label: string }[]) => (
    <select class="form-select" aria-label={label} value={value} onChange={(e) => onPick((e.target as HTMLSelectElement).value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
  );
  const number = (label: string, value: string, onInput: (v: string) => void, max?: number) => (
    <input class="form-control cond-num" type="number" inputMode="decimal" step="any" min={max === undefined ? undefined : 0} max={max} aria-label={label} aria-invalid={problem ? true : undefined} value={value} onInput={(e) => onInput((e.target as HTMLInputElement).value)} />
  );
  return (
    <div class={`cond-row${problem ? ' is-invalid' : ''}${leaf.not ? ' is-not' : ''}`}>
      <div class="cond-top">
        <button type="button" class="chip cond-not" aria-pressed={!!leaf.not} onClick={() => onChange({ ...leaf, not: !leaf.not || undefined })}>{t('adm.cond.not')}</button>
        {select(t('adm.ed.kind'), leaf.type, (v) => onChange({ ...newLeaf(v as LeafType), ...(leaf.not ? { not: true } : {}) }), kinds.map((k) => ({ value: k, label: t(`adm.ed.kind.${k}`) })))}
        <Button round size="sm" variant="link" icon="trash" label={t('adm.cond.remove')} disabled={!onRemove} onClick={onRemove} class="cond-del" />
      </div>
      {leaf.type === 'metric' && (
        <div class="cond-line is-metric">
          <MetricPick value={leaf.metric} onPick={(metric) => onChange({ ...leaf, metric })} />
          {select(t('admin.studio.cond'), leaf.op, (op) => onChange({ ...leaf, op: op as never, ...(op === 'between' ? { value2: leaf.value2 ?? leaf.value } : { value2: undefined }) }), (['gte', 'gt', 'lte', 'lt', 'eq', 'between'] as const).map((o) => ({ value: o, label: t(`adm.op.${o}`) })))}
          <div class="cond-values">
            {number(t('admin.studio.value'), leaf.value, (value) => onChange({ ...leaf, value }))}
            {leaf.op === 'between' && <><span class="muted">{t('adm.ed.and')}</span>{number(t('adm.ed.upper'), leaf.value2 ?? '', (value2) => onChange({ ...leaf, value2 }))}</>}
          </div>
        </div>
      )}
      {leaf.type === 'weekday' && <div class="cond-line">{select(t('adm.ed.kind.weekday'), leaf.weekday, (w) => onChange({ ...leaf, weekday: w as never }), WEEKDAYS.map((w) => ({ value: w, label: t(`adm.weekday.${w}`) })))}</div>}
      {leaf.type === 'trivia' && <div class="cond-line">{select(t('adm.cond.calendar'), leaf.trivia, (v) => onChange({ ...leaf, trivia: v as never }), TRIVIA_IDS.map((x) => ({ value: x, label: t(`adm.trivia.${x}`) })))}</div>}
      {leaf.type === 'date' && (() => {
        const [m = '01', day = '01'] = leaf.date.split('-');
        const days = new Date(Date.UTC(2024, Number(m), 0)).getUTCDate();
        const set = (mm: string, dd: string) => onChange({ ...leaf, date: `${mm}-${pad(Math.min(Number(dd), new Date(Date.UTC(2024, Number(mm), 0)).getUTCDate()))}` });
        return (
          <div class="cond-line is-date">
            {select(t('adm.ed.day'), day, (v) => set(m, v), Array.from({ length: days }, (_, i) => ({ value: pad(i + 1), label: String(i + 1) })))}
            {select(t('adm.ed.month'), m, (v) => set(v, day), MONTHS.map((n) => ({ value: pad(n), label: new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, n - 1, 1))) })))}
          </div>
        );
      })()}
      {leaf.type === 'hours' && (
        <div class="cond-line is-hours">
          <span class="muted">{t('adm.ed.from')}</span>{select(t('adm.ed.from'), leaf.from, (from) => onChange({ ...leaf, from }), Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: `${pad(h)}:00` })))}
          <span class="muted">{t('adm.ed.to')}</span>{select(t('adm.ed.to'), leaf.to, (to) => onChange({ ...leaf, to }), Array.from({ length: 24 }, (_, i) => ({ value: String(i + 1), label: `${pad(i + 1)}:00` })))}
        </div>
      )}
      {problem && <p class="form-error" role="alert">{t(`adm.rule.err.${problem}`)}</p>}
      {range && <p class="form-hint cond-spread">{t('adm.ed.spread', { low: nf.format(range.low), mid: nf.format(range.mid), high: nf.format(range.high) })}</p>}
    </div>
  );
}

function Adds({ onAdd, group }: { onAdd: (i: Item) => void; group?: boolean }) {
  const t = useT();
  return (
    <div class="cond-add">
      <Button size="sm" variant="outline" icon="plus" onClick={() => onAdd(newLeaf('metric'))}>{t('adm.cond.addMetric')}</Button>
      <Button size="sm" variant="outline" icon="calendar" onClick={() => onAdd(newLeaf('trivia'))}>{t('adm.cond.addCalendar')}</Button>
      {group && <Button size="sm" variant="outline" icon="menu" onClick={() => onAdd({ type: 'group', mode: 'any', items: [newLeaf('metric'), newLeaf('metric')] })}>{t('adm.ed.addGroup')}</Button>}
    </div>
  );
}
const Mode = ({ value, onChange }: { value: 'all' | 'any'; onChange: (m: 'all' | 'any') => void }) => {
  const t = useT();
  return <Segmented label={t('adm.cond.mode')} value={value} onChange={onChange} options={[{ value: 'all', label: t('adm.cond.all') }, { value: 'any', label: t('adm.cond.any') }]} />;
};

/** A condition built as sentences: a list joined by «all of» or «any of», with one level of groups and «not». */
export function CondEditor({ value: c, onChange, people, error }: { value: CondDraft; onChange: (c: CondDraft) => void; people: readonly Person[] | null; error: boolean }) {
  const t = useT(); const { locale } = useApp();
  if (c.raw) return (<><Alert tone="info">{t('adm.cond.rawText')}</Alert><p class="cond-sentence">{describeCond(c.raw, condLang(locale))}</p><pre class="code" tabIndex={0}>{stringify(c.raw)}</pre></>);
  const at = (i: number, item: Item | null) => onChange({ ...c, items: item ? c.items.map((x, k) => (k === i ? item : x)) : c.items.filter((_, k) => k !== i) });
  const group = (g: Group, i: number) => (
    <div class={`cond-group${g.not ? ' is-not' : ''}`} role="group" aria-label={t('adm.ed.groupN', { n: i + 1 })}>
      <div class="cond-top">
        <button type="button" class="chip cond-not" aria-pressed={!!g.not} onClick={() => at(i, { ...g, not: !g.not || undefined })}>{t('adm.cond.not')}</button>
        <Mode value={g.mode} onChange={(mode) => at(i, { ...g, mode })} />
        <Button round size="sm" variant="link" icon="trash" label={t('adm.ed.removeGroup')} onClick={() => at(i, null)} class="cond-del" />
      </div>
      {g.items.map((l, k) => <Row key={k} leaf={l} people={people} error={error} onChange={(n) => at(i, { ...g, items: g.items.map((x, j) => (j === k ? n : x)) })} onRemove={() => at(i, g.items.length > 1 ? { ...g, items: g.items.filter((_, j) => j !== k) } : null)} />)}
      <Adds onAdd={(item) => { if (item.type !== 'group') at(i, { ...g, items: [...g.items, item] }); }} />
    </div>
  );
  let sentence = '';
  const cond = draftToCond(c);
  if (cond && !(c.items.some((x) => (x.type === 'group' ? x.items.some(leafProblem) : leafProblem(x))))) sentence = describeCond(cond, condLang(locale));
  return (
    <div class="conds">
      {c.items.length > 1 && <Mode value={c.mode} onChange={(mode) => onChange({ ...c, mode })} />}
      {c.items.map((item, i) => (
        <div key={i} class="cond-item">
          {i > 0 && <span class="cond-join">{t(c.mode === 'all' ? 'adm.ed.andJoin' : 'adm.cond.or')}</span>}
          {item.type === 'group' ? group(item, i) : <Row leaf={item} people={people} error={error} onChange={(n) => at(i, n)} onRemove={() => at(i, null)} />}
        </div>
      ))}
      <Adds group onAdd={(item) => onChange({ ...c, items: [...c.items, item] })} />
      {sentence && <p class="cond-sentence" aria-live="polite">{sentence}</p>}
    </div>
  );
}
