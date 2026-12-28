import './app.css';
import './story.css';
import { buildBundle, decryptJSON, resolvePeriod, type TFn, type WrappedBundle } from '@git-wrapped/core';
import { GitHub, collectViewer } from '@git-wrapped/collect';
import { renderAdmin } from './admin';
import { renderDashboard } from './dashboard';
import { available, makeT, pickLocale, remember } from './i18n';
import { mountStory, type StoryHandle } from './story/engine';
import { esc } from './story/util';
import type { IndexRow, PersonFile, PublicConfig, SummaryRow } from './types';

const app = document.getElementById('app') as HTMLElement;
let cfg: PublicConfig; let locale = 'en'; let t: TFn; let story: StoryHandle | null = null;
let indexCache: IndexRow[] | null | undefined; let summaryCache: SummaryRow[] | null | undefined;

async function load<T>(path: string, text = false): Promise<T> {
  const res = await fetch(`./${path}`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return (text ? await res.text() : await res.json()) as T;
}
const tryLoad = async <T,>(p: string): Promise<T | null> => { try { return await load<T>(p); } catch { return null; } };

const titleHtml = (s: string): string => { const w = s.trim().split(/\s+/); const last = w.pop() ?? ''; return (w.length ? esc(w.join(' ')) + ' ' : '') + '<span>' + esc(last) + '</span>'; };
const initial = (n: string) => esc(n.replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase() || '?');

function shell(body: string, active: string): void {
  const langs = cfg.languages.filter((l) => available.includes(l));
  app.innerHTML = `${cfg.demo ? `<div class="banner">${esc(t('app.demoBanner'))}</div>` : ''}<div class="wrap"><header class="top"><a class="brand" href="#/">${esc(cfg.title)}</a><nav aria-label="Main">
    <a href="#/"${active === 'home' ? ' aria-current="page"' : ''}>${esc(t('nav.home'))}</a>${cfg.encrypted ? '' : `<a href="#/dashboard"${active === 'dash' ? ' aria-current="page"' : ''}>${esc(t('nav.dashboard'))}</a>`}${cfg.demo || !cfg.encrypted ? `<a href="#/admin"${active === 'admin' ? ' aria-current="page"' : ''}>${esc(t('nav.admin'))}</a>` : ''}
    ${langs.length > 1 ? `<select id="lang" aria-label="${esc(t('app.language'))}">${langs.map((l) => `<option value="${l}"${l === locale ? ' selected' : ''}>${l.toUpperCase()}</option>`).join('')}</select>` : ''}</nav></header><main id="main">${body}</main></div>`;
  document.getElementById('lang')?.addEventListener('change', (e) => { locale = (e.target as HTMLSelectElement).value; remember(locale); t = makeT(locale); document.documentElement.lang = locale; void route(); });
}

async function landing(): Promise<void> {
  const index = indexCache ??= await tryLoad<IndexRow[]>('data/index.json');
  const cards = (rows: IndexRow[]) => rows.map((r) => `<a class="person" href="#/me/${encodeURIComponent(r.id)}"><i>${initial(r.name)}</i><span>${esc(r.name)}<small>${esc(r.login ?? '')} · ${t('u.commits', { n: r.commits })}</small></span></a>`).join('');
  if (cfg.encrypted || !index) {
    shell(`<section class="hero"><p class="eyebrow">${esc(cfg.period)}</p><h1>${esc(cfg.title)}</h1><p class="lede">${esc(t('landing.locked'))}</p><p class="notice">${esc(t('landing.lockedNote'))}</p></section>`, 'home');
    return;
  }
  const sorted = [...index].sort((a, b) => a.name.localeCompare(b.name));
  shell(`<section class="hero"><p class="eyebrow">${esc(cfg.period)}</p><h1>${titleHtml(cfg.title)}</h1><p class="lede">${esc(t('landing.lead'))}</p>
    ${cfg.demo ? '' : `<p class="notice">${esc(t('app.privacy'))}</p>`}
    <div class="search">${cfg.demoId ? `<a class="btn primary" href="#/me/${esc(cfg.demoId)}">${esc(t('landing.demo'))}</a>` : ''}<a class="btn" href="#/live">${esc(t('landing.live'))}</a></div>
    ${cfg.demoId ? `<p class="muted" style="font-size:13px">${esc(t('landing.demoNote'))}</p>` : ''}</section>
    <section><p class="eyebrow" style="margin-bottom:10px">${esc(t('landing.people'))} · ${sorted.length}</p><div class="search"><input type="search" id="q" placeholder="${esc(t('landing.search'))}" aria-label="${esc(t('landing.search'))}"></div><div class="people" id="people">${cards(sorted)}</div></section>`, 'home');
  document.getElementById('q')?.addEventListener('input', (e) => {
    const q = (e.target as HTMLInputElement).value.trim().toLowerCase();
    const rows = sorted.filter((r) => r.name.toLowerCase().includes(q) || (r.login ?? '').toLowerCase().includes(q));
    (document.getElementById('people') as HTMLElement).innerHTML = rows.length ? cards(rows) : `<p class="muted">${esc(t('landing.none'))}</p>`;
  });
}

function showPerson(pf: PersonFile, active = 'home'): void {
  const years = Object.keys(pf.bundles).sort();
  let cur = pf.current;
  shell(`<div class="top" style="padding-bottom:0"><a class="btn" href="#/">${esc(t('view.back'))}</a>${years.length > 1 ? `<label class="muted" style="display:flex;gap:8px;align-items:center">${esc(t('view.year'))}<select id="yr">${years.map((y) => `<option${y === cur ? ' selected' : ''}>${esc(y)}</option>`).join('')}</select></label>` : ''}</div><div id="story"></div>`, active);
  const mount = () => {
    story?.destroy();
    const b = pf.bundles[cur] as WrappedBundle;
    const box = document.getElementById('story') as HTMLElement;
    if (!b || b.slides.length < 2) { box.innerHTML = `<p class="loading">${esc(t('view.empty'))}</p>`; return; }
    const start = Number(/[?&]s=(\d+)/.exec(location.hash)?.[1] ?? 0);
    story = mountStory(box, b, { t, locale, start });
  };
  document.getElementById('yr')?.addEventListener('change', (e) => { cur = (e.target as HTMLSelectElement).value; mount(); });
  mount();
}

async function person(id: string): Promise<void> {
  app.innerHTML = `<div class="loading">${esc(t('app.loading'))}</div>`;
  try { showPerson(await load<PersonFile>(`data/people/${encodeURIComponent(id)}.json`)); } catch { shell(`<p class="loading">${esc(t('app.error'))}</p>`, 'home'); }
}

async function personal(file: string, key: string): Promise<void> {
  app.innerHTML = `<div class="loading">${esc(t('app.loading'))}</div>`;
  try { showPerson(await decryptJSON<PersonFile>(await load<string>(`data/people/${encodeURIComponent(file)}.enc`, true), key)); }
  catch { shell(`<p class="loading">${esc(t('view.badDecrypt'))}</p>`, 'home'); }
}

function live(): void {
  shell(`<section class="hero"><p class="eyebrow">${esc(cfg.period)}</p><h1 style="font-size:clamp(34px,6vw,64px)">${esc(t('live.title'))}</h1><p class="lede">${esc(t('live.lead'))}</p>
    <div class="card" style="max-width:560px;display:grid;gap:12px"><label class="muted" style="display:grid;gap:6px;font-size:13px">${esc(t('live.token'))}<input type="password" id="tok" autocomplete="off" style="padding:11px 14px;border-radius:10px;border:1px solid var(--line);background:var(--bg)"></label>
    <label class="muted" style="display:grid;gap:6px;font-size:13px">${esc(t('live.orgs'))}<input type="text" id="orgs" style="padding:11px 14px;border-radius:10px;border:1px solid var(--line);background:var(--bg)"></label>
    <div class="search"><button class="btn primary" id="go">${esc(t('live.go'))}</button><a class="btn" target="_blank" rel="noopener noreferrer" href="https://github.com/settings/personal-access-tokens/new">${esc(t('live.create'))}</a></div><pre class="code" id="log" style="display:none;max-height:180px"></pre></div></section>`, 'home');
  const log = document.getElementById('log') as HTMLElement;
  document.getElementById('go')?.addEventListener('click', async () => {
    const token = (document.getElementById('tok') as HTMLInputElement).value.trim();
    if (!token) { log.style.display = 'block'; log.textContent = t('live.noToken'); return; }
    const orgs = (document.getElementById('orgs') as HTMLInputElement).value.split(',').map((x) => x.trim()).filter(Boolean);
    log.style.display = 'block'; log.textContent = t('live.working');
    try {
      const r = await collectViewer(new GitHub({ token }), { orgs, onProgress: (m) => { log.textContent += `\n${m}`; log.scrollTop = log.scrollHeight; } });
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const now = new Date(); const bundles: Record<string, WrappedBundle> = {};
      const years = new Set(r.events.commits.map((c) => Number(c.date.slice(0, 4)))); years.add(now.getUTCFullYear());
      for (const y of [...years].sort()) { const p = resolvePeriod({ mode: 'calendar-year', year: y }, now); bundles[p.label] = buildBundle({ person: { id: r.login, name: r.name, login: r.login }, events: r.events, period: p, tz, me: [r.login], sources: ['github'], now }); }
      showPerson({ v: 1, id: r.login, name: r.name, login: r.login, current: String(now.getUTCFullYear()), bundles });
    } catch (e) { log.textContent += `\n${e instanceof Error ? e.message : String(e)}`; }
  });
}

async function route(): Promise<void> {
  story?.destroy(); story = null;
  const h = location.hash;
  const m = /^#u=([^&]+)&k=(.+)$/.exec(h);
  if (m) return personal(decodeURIComponent(m[1] as string), decodeURIComponent(m[2] as string));
  const me = /^#\/me\/([^?]+)/.exec(h);
  if (me) return person(decodeURIComponent(me[1] as string));
  if (h === '#/live') return live();
  if (h === '#/admin') {
    shell('<div id="admin-root"></div>', 'admin');
    return renderAdmin(document.getElementById('admin-root') as HTMLElement, { t, load: (p) => load(p), encrypted: cfg.encrypted });
  }
  if (h === '#/dashboard') {
    const rows = summaryCache ??= await tryLoad<SummaryRow[]>('data/summary.json');
    shell('<div id="dash-root"></div>', 'dash');
    const el = document.getElementById('dash-root') as HTMLElement;
    if (!rows) el.innerHTML = `<p class="loading">${esc(t('dash.noSummary'))}</p>`; else renderDashboard(el, rows, t, locale);
    return;
  }
  return landing();
}

async function boot(): Promise<void> {
  app.innerHTML = '<div class="loading">…</div>';
  try { cfg = await load<PublicConfig>('data/config.json'); } catch { app.innerHTML = '<div class="loading">No data found. Run <code>git-wrapped build</code> first.</div>'; return; }
  locale = pickLocale(cfg.languages); t = makeT(locale); document.documentElement.lang = locale; document.title = cfg.title;
  window.addEventListener('hashchange', () => void route());
  await route();
}
void boot();
