import { useMemo, useState } from 'preact/hooks';
import { ConfigSchema } from '@git-wrapped/core';
import { useApp } from '../../ctx';
import { hrefs } from '../../route';
import { Alert, Card, Switch } from '../../ui/kit';
import { SelectField, TextField } from '../../ui/inputs';
import { ConfigOutput } from './ConfigOutput';

const PERIODS = ['calendar-year', 'rolling-12-months', 'half-year', 'quarter', 'three-years', 'custom'] as const;
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

function MonthDay({ label, dayLabel, value, onChange, months }: { label: string; dayLabel: string; value: string; onChange: (v: string) => void; months: string[] }) {
  const [m = '01', d = '01'] = value.split('-');
  return (
    <div class="pair">
      <SelectField label={label} value={m} onChange={(v) => onChange(`${v}-${d}`)} options={months.map((n, i) => ({ value: String(i + 1).padStart(2, '0'), label: n }))} />
      <SelectField label={dayLabel} value={d} onChange={(v) => onChange(`${m}-${v}`)} options={DAYS.map((x) => ({ value: x, label: String(Number(x)) }))} />
    </div>
  );
}

/** Builds the data selection step by step; the result is the part of the configuration file it changes. */
export function DataTab() {
  const { t, locale } = useApp();
  const [st, setSt] = useState({ mode: 'calendar-year', start: '09-01', months: '12', publish: '12-01', vis: 'public', org: '', glHost: '', glGroups: '', inc: '*', exc: '', arch: false, forks: false });
  const set = (p: Partial<typeof st>) => setSt({ ...st, ...p });
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, i, 1)))), [locale]);

  const { patch, issues } = useMemo(() => {
    const repos = { include: list(st.inc).length ? list(st.inc) : ['*'], exclude: list(st.exc), archived: st.arch, forks: st.forks };
    const sources: unknown[] = [];
    if (st.org.trim()) sources.push({ type: 'github', org: st.org.trim(), token_env: 'GITHUB_TOKEN', repos });
    if (st.glHost.trim() && list(st.glGroups).length) sources.push({ type: 'gitlab', host: st.glHost.trim(), groups: list(st.glGroups), token_env: 'GITLAB_TOKEN', repos });
    const patch = { period: st.mode === 'custom' ? { mode: st.mode, start: st.start, months: Number(st.months) } : { mode: st.mode }, publish_on: st.publish, visibility: st.vis, sources };
    const parsed = ConfigSchema.safeParse({ title: 'x', ...patch });
    const issues = [...(parsed.success ? [] : parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`)), ...(sources.length ? [] : ['sources'])];
    return { patch, issues };
  }, [st]);
  const orgErr = !st.org.trim() && !st.glHost.trim() ? t('data.err.source') : null;
  const monthsNum = Number(st.months);

  return (
    <div class="stack">
      <div class="two-col">
        <div class="stack">
          <Card title={t('data.period.title')}>
            <p class="muted">{t('data.period.text')}</p>
            <div class="form-grid">
              <SelectField label={t('admin.period')} value={st.mode} onChange={(v) => set({ mode: v })} options={PERIODS.map((m) => ({ value: m, label: t(`admin.period.${m}`) }))} />
              {st.mode === 'custom' && <MonthDay dayLabel={t("data.day")} label={t('admin.start')} value={st.start} months={months} onChange={(v) => set({ start: v })} />}
              {st.mode === 'custom' && <TextField label={t('admin.months')} type="number" min={1} max={60} value={st.months} onInput={(v) => set({ months: v })} error={monthsNum >= 1 && monthsNum <= 60 ? null : t('data.err.months')} ok={monthsNum >= 1 && monthsNum <= 60} />}
              <MonthDay dayLabel={t("data.day")} label={t('admin.publish')} value={st.publish} months={months} onChange={(v) => set({ publish: v })} />
            </div>
          </Card>
          <Card title={t('data.sources.title')}>
            <p class="muted">{t('data.sources.text')}</p>
            <div class="form-grid">
              <TextField label={t('admin.org')} value={st.org} onInput={(v) => set({ org: v })} mono ok={!!st.org.trim()} error={orgErr} />
              <TextField label={t('data.gitlabHost')} value={st.glHost} onInput={(v) => set({ glHost: v })} placeholder="gitlab.example.com" mono />
              <TextField label={t('data.gitlabGroups')} value={st.glGroups} onInput={(v) => set({ glGroups: v })} placeholder="group-a, group-b" mono hint={t('data.listHint')} />
              <SelectField label={t('admin.visibility')} value={st.vis} onChange={(v) => set({ vis: v })} options={[{ value: 'public', label: t('admin.vis.public') }, { value: 'all', label: t('admin.vis.all') }]} />
            </div>
          </Card>
          <Card title={t('data.filter.title')}>
            <div class="form-grid">
              <TextField label={t('admin.include')} value={st.inc} onInput={(v) => set({ inc: v })} mono hint={t('data.listHint')} />
              <TextField label={t('admin.exclude')} value={st.exc} onInput={(v) => set({ exc: v })} placeholder="legacy_*, *-fork" mono />
            </div>
            <div class="switches"><Switch label={t('admin.archived')} checked={st.arch} onChange={(v) => set({ arch: v })} /><Switch label={t('admin.forks')} checked={st.forks} onChange={(v) => set({ forks: v })} /></div>
          </Card>
        </div>
        <div class="stack sticky-col">
          {issues.length === 0 ? <Alert tone="success" title={t('admin.valid')}>{t('data.validText')}</Alert> : <Alert tone="warning" title={t('admin.invalid')}>{issues.includes('sources') ? t('data.err.source') : issues.join('; ')}</Alert>}
          <ConfigOutput patch={patch} valid={issues.length === 0 && (st.mode !== 'custom' || (monthsNum >= 1 && monthsNum <= 60))} title={t('data.prTitle')} next={hrefs.admin('data')} />
        </div>
      </div>
    </div>
  );
}
