import { useEffect, useMemo, useState } from 'preact/hooks';
import { METRICS, autoRarity, evalCond, type Cond, type MetricId, type Stats, type WrappedBundle } from '@git-wrapped/core';
import { stringify } from 'yaml';
import { useApp } from '../../ctx';
import { loadIndex, load } from '../../data';
import { hrefs } from '../../route';
import { IC } from '../../story/util';
import type { PersonFile } from '../../types';
import { Card, Skeleton } from '../../ui/kit';
import { SelectField, TextField } from '../../ui/inputs';
import { BadgeIcon } from '../../ui/icons';
import { ConfigOutput } from './ConfigOutput';

const OPS = [['gte', '≥'], ['gt', '>'], ['lte', '≤'], ['lt', '<']] as const;

/** Designs a badge: pick a metric and a condition and see how many people would earn it. */
export function StudioTab() {
  const { t, cfg, session } = useApp();
  const [st, setSt] = useState({ name: t('admin.studio.sample'), metric: 'streak' as MetricId, op: 'gte', value: '14', icon: 'flame' });
  const [people, setPeople] = useState<{ name: string; stats: Stats }[] | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const out: { name: string; stats: Stats }[] = [];
      try {
        if (!cfg.encrypted) {
          const idx = (await loadIndex()) ?? [];
          for (const p of idx.slice(0, 40)) { const pf = await load<PersonFile>(`data/people/${encodeURIComponent(p.id)}.json`); const b = pf.bundles[pf.current] as WrappedBundle; out.push({ name: pf.name, stats: b.stats }); }
        }
      } catch { /* the preview then counts nobody */ }
      if (live) setPeople(out);
    })();
    return () => { live = false; };
  }, [cfg.encrypted, session.login]);

  const metrics = Object.values(METRICS);
  const num = Number(st.value);
  const validNum = st.value.trim() !== '' && Number.isFinite(num);
  const slug = st.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'rule';
  const result = useMemo(() => {
    const cond = { metric: st.metric, [st.op]: num } as Cond;
    const won = (people ?? []).filter((p) => evalCond(cond, p.stats) === true);
    return { won, rar: autoRarity(won.length, people?.length || 1) };
  }, [st, people]);
  const patch = { badges: [{ id: slug, icon: st.icon, rarity: 'auto', when: { metric: st.metric, [st.op]: num } }] };
  return (
    <div class="two-col">
      <Card title={t('admin.studio.badge')}>
        <div class="form-grid">
          <TextField label={t('admin.studio.name')} value={st.name} onInput={(v) => setSt({ ...st, name: v })} error={st.name.trim() ? null : t('data.err.required')} ok={!!st.name.trim()} />
          <SelectField label={t('admin.studio.metric')} value={st.metric} onChange={(v) => setSt({ ...st, metric: v })} options={metrics.map((m) => ({ value: m.id, label: m.label }))} />
          <SelectField label={t('admin.studio.cond')} value={st.op} onChange={(v) => setSt({ ...st, op: v })} options={OPS.map(([k, l]) => ({ value: k, label: l }))} />
          <TextField label={t('admin.studio.value')} type="number" value={st.value} onInput={(v) => setSt({ ...st, value: v })} error={validNum ? null : t('data.err.number')} ok={validNum} />
          <SelectField label={t('admin.studio.icon')} value={st.icon} onChange={(v) => setSt({ ...st, icon: v })} options={Object.keys(IC).map((k) => ({ value: k, label: k }))} />
        </div>
      </Card>
      <div class="stack sticky-col">
        <Card title={t('admin.studio.preview')}>
          {people === null ? <Skeleton lines={3} /> : (
            <div class="badge-preview">
              <span class={`hex rarity-${result.rar}`} aria-hidden="true"><BadgeIcon shapes={IC[st.icon] ?? ''} /></span>
              <div><b class="badge-name">{st.name}</b><br /><span class="muted">{t('admin.studio.rarity')}: {t(`rarity.${result.rar}`)}</span></div>
            </div>
          )}
          {people !== null && <p class="muted">{people.length ? t('admin.studio.win', { w: result.won.length, p: people.length }) : t('admin.studio.noData')}{result.won.length > 0 && `: ${result.won.slice(0, 6).map((p) => p.name).join(', ')}`}</p>}
        </Card>
        <ConfigOutput patch={patch} valid={validNum && !!st.name.trim()} title={t('admin.studio.prTitle')} next={hrefs.admin('studio')} pr={false} hint={t('admin.studio.rulesHint')} />
      </div>
    </div>
  );
}
