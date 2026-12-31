import { stringify } from 'yaml';
import type { Rarity, Years } from '@git-wrapped/core';
import { setExtra, toRule, type RuleDraft } from './rules';
import { PickGrid } from '../../../ui/choices';
import { Segmented, Switch } from '../../../ui/kit';
import { TextField } from '../../../ui/inputs';
import { Block, useT } from './kit';

type YearMode = 'all' | 'from' | 'to' | 'some';
const modeOf = (y: Years | undefined): YearMode =>
  y === undefined ? 'all' : Array.isArray(y) ? 'some' : y.to !== undefined && y.from === undefined ? 'to' : 'from';

export function Options({
  d,
  set,
  isNew,
  id,
  onId,
  idError,
  auto,
  years,
}: {
  d: RuleDraft;
  set: (next: RuleDraft) => void;
  isNew: boolean;
  id: string;
  onId: (v: string) => void;
  idError: string | null;
  auto: Rarity;
  years: number[];
}) {
  const t = useT();
  const y = d.extra?.years as Years | undefined;
  const mode = modeOf(y);
  const rarity = d.rarity;
  const setYears = (v: Years | undefined) => set(setExtra(d, 'years', v));
  const year = (label: string, value: number | undefined, onPick: (v: number) => void) => (
    <label class="year-pick">
      <span>{label}</span>
      <select class="form-select" value={value} onChange={(e) => onPick(Number((e.target as HTMLSelectElement).value))}>
        {years.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
  const range = (y && !Array.isArray(y) ? y : {}) as { from?: number; to?: number };
  const chosen = Array.isArray(y) ? y : [];
  const current = years[years.length - 2] ?? years[years.length - 1]!;
  const sample = (n: Rarity) => (
    <span class="rarity-sample">
      <span class={`hex rarity-${n}`} aria-hidden="true" />
      <small>{t(`rarity.${n}`)}</small>
    </span>
  );
  return (
    <>
      <Block title={t('admin.studio.rarity')} hint={rarity === 'auto' ? t('adm.rule.rarityAutoHint') : undefined}>
        <PickGrid
          class="is-rarity"
          label={t('admin.studio.rarity')}
          value={String(rarity)}
          onChange={(v) => set({ ...d, rarity: v === 'auto' ? 'auto' : Number(v) } as RuleDraft)}
          options={[
            ...(d.kind === 'badge'
              ? [
                  {
                    value: 'auto',
                    label: t('adm.ed.autoNow', { rarity: t(`rarity.${auto}`) }),
                    content: (
                      <span class="rarity-sample">
                        <span class={`hex rarity-${auto}`} aria-hidden="true">
                          A
                        </span>
                        <small>{t('adm.rule.rarityAuto')}</small>
                        <small class="muted">{t(`rarity.${auto}`)}</small>
                      </span>
                    ),
                  },
                ]
              : []),
            ...([0, 1, 2, 3] as const).map((n) => ({ value: String(n), label: t(`rarity.${n}`), content: sample(n) })),
          ]}
        />
      </Block>
      {d.kind === 'badge' && (
        <Block title={t('adm.studio.secret')}>
          <Switch label={t('adm.rule.secret')} checked={d.secret} onChange={(secret) => set({ ...d, secret })} />
        </Block>
      )}
      <Block title={t('adm.ed.years')}>
        <Segmented
          label={t('adm.ed.years')}
          value={mode}
          onChange={(m) =>
            setYears(
              m === 'all' ? undefined : m === 'from' ? { from: current } : m === 'to' ? { to: current } : [current],
            )
          }
          options={(['all', 'from', 'to', 'some'] as const).map((m) => ({ value: m, label: t(`adm.ed.years.${m}`) }))}
        />
        {(mode === 'from' || mode === 'to') && (
          <div class="year-range">
            {range.from !== undefined && year(t('adm.ed.from'), range.from, (from) => setYears({ ...range, from }))}
            {range.to !== undefined && year(t('adm.ed.to'), range.to, (to) => setYears({ ...range, to }))}
            {(range.from === undefined || range.to === undefined) && (
              <button
                type="button"
                class="btn btn-link btn-sm"
                onClick={() =>
                  setYears(
                    range.from === undefined ? { from: range.to, to: range.to } : { from: range.from, to: range.from },
                  )
                }
              >
                {t(range.from === undefined ? 'adm.ed.addFrom' : 'adm.ed.addTo')}
              </button>
            )}
          </div>
        )}
        {mode === 'some' && (
          <div class="chips" role="group" aria-label={t('adm.ed.years.some')}>
            {[...new Set([...years, ...chosen])].sort().map((n) => (
              <button
                type="button"
                key={n}
                class="chip"
                aria-pressed={chosen.includes(n)}
                onClick={() => setYears(chosen.includes(n) ? chosen.filter((x) => x !== n) : [...chosen, n].sort())}
              >
                {n}
              </button>
            ))}
          </div>
        )}
        {mode === 'some' && !chosen.length && (
          <p class="form-error" role="alert">
            {t('adm.rule.err.years')}
          </p>
        )}
        {mode === 'from' && range.to !== undefined && range.from! > range.to && (
          <p class="form-error" role="alert">
            {t('adm.rule.err.years')}
          </p>
        )}
      </Block>
      <Block title={t('adm.rule.id')}>
        <TextField
          label={t('adm.rule.id')}
          value={id}
          onInput={onId}
          mono
          disabled={!isNew}
          error={idError}
          hint={t('adm.rule.idHint')}
        />
      </Block>
      <details class="yaml">
        <summary>{t('adm.rule.yaml')}</summary>
        <pre class="code" tabIndex={0}>
          {stringify([toRule({ ...d, id })]).replace(/\n$/, '')}
        </pre>
      </details>
    </>
  );
}
