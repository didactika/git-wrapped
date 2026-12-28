import type { TFn } from '@git-wrapped/core';
import { esc } from './story/util';
import type { SummaryRow } from './types';

/** Panel de administración: todas las personas que participaron en los proyectos elegidos, con filtros. */
export function renderDashboard(el: HTMLElement, rows: SummaryRow[], t: TFn, locale: string): void {
  const nf = new Intl.NumberFormat(locale);
  const projects = [...new Set(rows.flatMap((r) => Object.keys(r.repos)))].sort();
  const months = [...new Set(rows.flatMap((r) => Object.values(r.repos).flatMap((x) => Object.keys(x.months))))].sort();
  const st = { proj: new Set(projects), from: months[0] ?? '', q: '', sel: new Set(rows.map((r) => r.id)) };

  el.innerHTML = `<h1 style="font-size:36px">${esc(t('dash.title'))}</h1><p class="lede" style="margin:6px 0 18px">${esc(t('dash.lead'))}</p>
    <div class="panel"><aside>
      <div><h4>${esc(t('dash.projects'))}</h4><div class="chips" id="d-proj"></div></div>
      <label>${esc(t('dash.from'))}<select id="d-from">${months.map((m) => `<option value="${m}">${m}</option>`).join('')}</select></label>
      <div><h4>${esc(t('dash.people'))}</h4><input type="search" id="d-q" placeholder="${esc(t('dash.search'))}" aria-label="${esc(t('dash.search'))}"><div style="display:flex;gap:8px;margin:8px 0"><button class="chip" id="d-all">${esc(t('dash.all'))}</button><button class="chip" id="d-none">${esc(t('dash.none'))}</button></div><div class="list" id="d-list"></div></div>
    </aside><div style="display:grid;gap:16px;min-width:0"><div class="kp" id="d-kp"></div>
      <div class="grid g2"><div class="card"><h4 class="eyebrow">${esc(t('dash.byMonth'))}</h4><svg class="chart" id="d-chart" viewBox="0 0 300 110" role="img" aria-label="${esc(t('dash.byMonth'))}"></svg></div><div class="card"><h4 class="eyebrow">${esc(t('dash.byPerson'))}</h4><div class="bars" id="d-bars"></div></div></div>
      <div class="tw" tabindex="0"><table id="d-table"></table></div><p class="muted" style="font-size:13px">${esc(t('dash.note'))}</p></div></div>`;

  const q = <T extends HTMLElement>(s: string) => el.querySelector(s) as T;
  const stats = (r: SummaryRow) => {
    let commits = 0; let add = 0; let np = 0; const perMonth: Record<string, number> = {};
    for (const [name, v] of Object.entries(r.repos)) {
      if (!st.proj.has(name)) continue;
      let any = false;
      for (const [m, n] of Object.entries(v.months)) { if (m >= st.from) { commits += n; perMonth[m] = (perMonth[m] ?? 0) + n; any = true; } }
      if (any) { np++; add += v.additions; }
    }
    return { commits, add, np, perMonth };
  };
  const participated = (r: SummaryRow) => Object.keys(r.repos).some((n) => st.proj.has(n));
  const projChips = () => { q('#d-proj').innerHTML = projects.map((p) => `<button class="chip" data-p="${esc(p)}" aria-pressed="${st.proj.has(p)}">${esc(p)}</button>`).join(''); };
  const list = () => {
    q('#d-list').innerHTML = rows.filter((r) => participated(r) && r.name.toLowerCase().includes(st.q)).sort((a, b) => a.name.localeCompare(b.name)).map((r) => `<label><input type="checkbox" data-id="${esc(r.id)}"${st.sel.has(r.id) ? ' checked' : ''}><span>${esc(r.name)} <small class="muted">${esc(t('dash.status.' + r.status))}</small></span><small class="muted">${stats(r).commits}</small></label>`).join('');
  };
  const out = () => {
    const chosen = rows.filter((r) => participated(r) && st.sel.has(r.id)).sort((a, b) => a.name.localeCompare(b.name));
    const sums = chosen.map((r) => ({ r, s: stats(r) }));
    const tc = sums.reduce((n, x) => n + x.s.commits, 0); const ta = sums.reduce((n, x) => n + x.s.add, 0);
    q('#d-kp').innerHTML = [[chosen.length, t('dash.persons')], [nf.format(tc), t('dash.commits')], ['+' + nf.format(ta), t('dash.lines')], [nf.format(chosen.reduce((n, r) => n + r.prs, 0)), t('dash.prs')], [nf.format(chosen.reduce((n, r) => n + r.reviews, 0)), t('dash.reviews')]].map((k) => `<div><b>${k[0]}</b><span>${esc(String(k[1]))}</span></div>`).join('');
    const mm = months.filter((m) => m >= st.from).slice(-12); const agg = new Map<string, number>(); sums.forEach((x) => { for (const [m, n] of Object.entries(x.s.perMonth)) agg.set(m, (agg.get(m) ?? 0) + n); });
    const mx = Math.max(1, ...mm.map((m) => agg.get(m) ?? 0));
    q('#d-chart').innerHTML = mm.map((m, i) => { const v = agg.get(m) ?? 0; const h = (v / mx) * 84; const w = 280 / Math.max(1, mm.length); const x = 6 + i * w; return `<rect x="${x.toFixed(1)}" y="${(92 - h).toFixed(1)}" width="${(w * 0.72).toFixed(1)}" height="${Math.max(0.5, h).toFixed(1)}" rx="2"><title>${m} · ${v}</title></rect><text x="${(x + w * 0.36).toFixed(1)}" y="102">${m.slice(5)}</text>`; }).join('');
    const mp = Math.max(1, ...sums.map((x) => x.s.commits));
    q('#d-bars').innerHTML = sums.map((x) => `<div><span>${esc(x.r.name)}</span><i style="width:${((x.s.commits / mp) * 100).toFixed(0)}%"></i><span>${x.s.commits}</span></div>`).join('');
    q('#d-table').innerHTML = `<thead><tr><th>${esc(t('dash.th.person'))}</th><th>${esc(t('dash.th.status'))}</th><th>${esc(t('dash.th.projects'))}</th><th>${esc(t('dash.commits'))}</th><th>${esc(t('dash.lines'))}</th><th>${esc(t('dash.th.first'))}</th><th>${esc(t('dash.th.last'))}</th></tr></thead><tbody>${sums.map((x) => `<tr><td><b>${esc(x.r.name)}</b></td><td><span class="status">${esc(t('dash.status.' + x.r.status))}</span></td><td>${x.s.np}</td><td>${x.s.commits}</td><td>+${nf.format(x.s.add)}</td><td>${esc(x.r.first ?? '–')}</td><td>${esc(x.r.last ?? '–')}</td></tr>`).join('')}</tbody>`;
  };
  q('#d-proj').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const p = b.dataset.p as string; if (st.proj.has(p) && st.proj.size === 1) return; st.proj.has(p) ? st.proj.delete(p) : st.proj.add(p); projChips(); list(); out(); });
  q<HTMLSelectElement>('#d-from').addEventListener('change', (e) => { st.from = (e.target as HTMLSelectElement).value; list(); out(); });
  q('#d-q').addEventListener('input', (e) => { st.q = (e.target as HTMLInputElement).value.toLowerCase(); list(); });
  q('#d-list').addEventListener('change', (e) => { const i = e.target as HTMLInputElement; const id = i.dataset.id as string; i.checked ? st.sel.add(id) : st.sel.delete(id); out(); });
  q('#d-all').addEventListener('click', () => { st.sel = new Set(rows.map((r) => r.id)); list(); out(); });
  q('#d-none').addEventListener('click', () => { st.sel = new Set(); list(); out(); });
  projChips(); list(); out();
}
