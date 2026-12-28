import { ConfigSchema, METRICS, autoRarity, evalCond, type Cond, type MetricId, type Stats, type TFn, type WrappedBundle } from '@git-wrapped/core';
import { stringify } from 'yaml';
import { IC, esc, icon } from './story/util';
import type { PersonFile } from './types';

export interface AdminEnv { t: TFn; load: (path: string) => Promise<unknown>; encrypted: boolean }

const PERIODS = ['calendar-year', 'rolling-12-months', 'half-year', 'quarter', 'three-years', 'custom'] as const;

export async function renderAdmin(el: HTMLElement, env: AdminEnv): Promise<void> {
  const { t } = env;
  let tab: 'select' | 'studio' = 'select';
  const st = { mode: 'calendar-year', start: '09-01', months: 12, publish: '12-01', vis: 'public', org: 'my-org', glHost: '', glGroups: '', inc: '*', exc: '', arch: false, forks: false };
  const people: { name: string; stats: Stats }[] = [];
  try {
    const idx = (await env.load('data/index.json')) as { id: string }[];
    for (const p of idx.slice(0, 40)) { const pf = (await env.load(`data/people/${p.id}.json`)) as PersonFile; const b = pf.bundles[pf.current] as WrappedBundle; people.push({ name: pf.name, stats: b.stats }); }
  } catch { /* instancia cifrada o sin índice */ }
  const studio = { kind: 'badge' as 'badge' | 'arch', name: 'Mi insignia', metric: 'streak' as MetricId, op: 'gte', value: 14, icon: 'flame' };

  const draw = () => {
    el.innerHTML = `<h1 style="font-size:36px;margin-bottom:6px">${esc(t('admin.title'))}</h1><p class="note" style="margin-bottom:16px">${esc(t('admin.sandbox'))}</p>
      <div class="chips" role="tablist" style="margin-bottom:16px"><button class="chip" role="tab" data-tab="select" aria-pressed="${tab === 'select'}">${esc(t('admin.tab.select'))}</button><button class="chip" role="tab" data-tab="studio" aria-pressed="${tab === 'studio'}">${esc(t('admin.tab.studio'))}</button></div><div id="adm"></div>`;
    el.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab as typeof tab; draw(); }));
    (tab === 'select' ? selectTab : studioTab)(el.querySelector('#adm') as HTMLElement);
  };

  function selectTab(box: HTMLElement): void {
    box.innerHTML = `<div class="panel"><aside>
      <label>${esc(t('admin.period'))}<select id="a-mode">${PERIODS.map((m) => `<option value="${m}"${m === st.mode ? ' selected' : ''}>${esc(t('admin.period.' + m))}</option>`).join('')}</select></label>
      <div id="a-cust" ${st.mode === 'custom' ? '' : 'hidden'} style="display:${st.mode === 'custom' ? 'grid' : 'none'};grid-template-columns:1fr 1fr;gap:8px"><label>${esc(t('admin.start'))}<input type="text" id="a-start" value="${esc(st.start)}"></label><label>${esc(t('admin.months'))}<input type="number" id="a-months" min="1" max="60" value="${st.months}"></label></div>
      <label>${esc(t('admin.publish'))}<input type="text" id="a-pub" value="${esc(st.publish)}"></label>
      <label>${esc(t('admin.visibility'))}<select id="a-vis"><option value="public"${st.vis === 'public' ? ' selected' : ''}>${esc(t('admin.vis.public'))}</option><option value="all"${st.vis === 'all' ? ' selected' : ''}>${esc(t('admin.vis.all'))}</option></select></label>
      <label>${esc(t('admin.org'))}<input type="text" id="a-org" value="${esc(st.org)}"></label>
      <label>${esc(t('admin.gitlab'))}<input type="text" id="a-glh" placeholder="gitlab.example.com" value="${esc(st.glHost)}"><input type="text" id="a-glg" placeholder="group-a, group-b" value="${esc(st.glGroups)}" style="margin-top:6px"></label>
      <label>${esc(t('admin.include'))}<input type="text" id="a-inc" value="${esc(st.inc)}"></label>
      <label>${esc(t('admin.exclude'))}<input type="text" id="a-exc" value="${esc(st.exc)}" placeholder="legacy_*, *-fork"></label>
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="a-arch"${st.arch ? ' checked' : ''}> ${esc(t('admin.archived'))}</label>
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="a-forks"${st.forks ? ' checked' : ''}> ${esc(t('admin.forks'))}</label></aside>
      <div style="display:grid;gap:10px"><p class="eyebrow">${esc(t('admin.config'))}</p><div id="a-status"></div><pre class="code" id="a-yaml"></pre></div></div>`;
    const out = () => {
      const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
      const repos = { include: list(st.inc).length ? list(st.inc) : ['*'], exclude: list(st.exc), archived: st.arch, forks: st.forks };
      const sources: unknown[] = [];
      if (st.org) sources.push({ type: 'github', org: st.org, token_env: 'GITHUB_TOKEN', repos });
      if (st.glHost && st.glGroups) sources.push({ type: 'gitlab', host: st.glHost, groups: list(st.glGroups), token_env: 'GITLAB_TOKEN', repos });
      const raw = { title: 'My Wrapped', languages: ['es', 'en'], period: st.mode === 'custom' ? { mode: st.mode, start: st.start, months: Number(st.months) } : { mode: st.mode }, publish_on: st.publish, visibility: st.vis, people_mode: 'all-contributors', sources };
      const parsed = ConfigSchema.safeParse(raw);
      (box.querySelector('#a-yaml') as HTMLElement).textContent = stringify(raw);
      (box.querySelector('#a-status') as HTMLElement).innerHTML = parsed.success ? `<span class="status">${esc(t('admin.valid'))}</span>` : `<span class="status" style="color:var(--orange)">${esc(t('admin.invalid'))}: ${esc(parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; '))}</span>`;
    };
    box.addEventListener('input', (e) => {
      const el2 = e.target as HTMLInputElement; const id = el2.id;
      if (id === 'a-mode') { st.mode = el2.value; draw(); return; }
      if (id === 'a-start') st.start = el2.value; else if (id === 'a-months') st.months = Number(el2.value); else if (id === 'a-pub') st.publish = el2.value; else if (id === 'a-vis') st.vis = el2.value;
      else if (id === 'a-org') st.org = el2.value; else if (id === 'a-glh') st.glHost = el2.value; else if (id === 'a-glg') st.glGroups = el2.value; else if (id === 'a-inc') st.inc = el2.value; else if (id === 'a-exc') st.exc = el2.value;
      else if (id === 'a-arch') st.arch = el2.checked; else if (id === 'a-forks') st.forks = el2.checked;
      out();
    });
    out();
  }

  function studioTab(box: HTMLElement): void {
    const metrics = Object.values(METRICS);
    box.innerHTML = `<div class="studio"><div>
      <label>${esc(t('admin.studio.name'))}<input type="text" id="s-name" value="${esc(studio.name)}"></label>
      <label>${esc(t('admin.studio.metric'))}<select id="s-metric">${metrics.map((m) => `<option value="${m.id}"${m.id === studio.metric ? ' selected' : ''}>${esc(m.label)}</option>`).join('')}</select></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label>${esc(t('admin.studio.cond'))}<select id="s-op">${[['gte', '≥'], ['gt', '>'], ['lte', '≤'], ['lt', '<']].map(([k, l]) => `<option value="${k}"${k === studio.op ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>${esc(t('admin.studio.value'))}<input type="number" id="s-value" value="${studio.value}"></label></div>
      <label>${esc(t('admin.studio.icon'))}<select id="s-icon">${Object.keys(IC).map((k) => `<option${k === studio.icon ? ' selected' : ''}>${k}</option>`).join('')}</select></label></div>
      <div id="s-out"></div></div>`;
    const out = () => {
      const cond = { metric: studio.metric, [studio.op]: Number(studio.value) } as Cond;
      const won = people.filter((p) => evalCond(cond, p.stats) === true);
      const rar = autoRarity(won.length, people.length || 1);
      const slug = studio.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'rule';
      const yaml = stringify({ id: slug, icon: studio.icon, rarity: 'auto', when: { metric: studio.metric, [studio.op]: Number(studio.value) } });
      (box.querySelector('#s-out') as HTMLElement).innerHTML = `<div style="display:flex;gap:14px;align-items:center"><span style="width:64px;height:74px;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);background:${['#8A91AD', '#4F5BFF', '#9A7BFF', '#F2B705'][rar]};display:grid;place-items:center;color:#10121C"><span style="width:28px;height:28px;display:block;fill:none;stroke:currentColor;stroke-width:2">${icon(studio.icon).replace('<svg', '<svg width="28" height="28" fill="none" stroke="currentColor" stroke-width="2"')}</span></span><div><b style="font:800 22px var(--display)">${esc(studio.name)}</b><br><span class="muted">${esc(t('admin.studio.rarity'))}: ${esc(t('rarity.' + rar))}</span></div></div>
        <p class="muted">${esc(t('admin.studio.win', { w: won.length, p: people.length }))}${won.length ? ': ' + esc(won.slice(0, 6).map((p) => p.name).join(', ')) : ' (' + esc(t('admin.studio.none')) + ')'}</p><pre class="code">${esc(yaml)}</pre>`;
    };
    box.addEventListener('input', (e) => {
      const el2 = e.target as HTMLInputElement; const id = el2.id;
      if (id === 's-name') studio.name = el2.value; else if (id === 's-metric') studio.metric = el2.value as MetricId; else if (id === 's-op') studio.op = el2.value; else if (id === 's-value') studio.value = Number(el2.value); else if (id === 's-icon') studio.icon = el2.value;
      out();
    });
    out();
  }
  draw();
}
