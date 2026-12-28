import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { WrappedBundle } from '@git-wrapped/core';
import { describe as shapeOf, planFor } from '../audio/choreo';
import { profileOf } from '../audio/cues';
import { soundtrack } from '../audio/soundtrack';
import { useApp } from '../ctx';
import { hrefs } from '../route';
import { openSheet } from '../story/detail';
import { mountStory, type StoryHandle } from '../story/engine';
import { Button, ChipGroup, EmptyState, LinkButton, Skeleton } from '../ui/kit';
import { Icon } from '../ui/icons';
import { archetypeName, bundleYear, sortedKeys } from '../ui/labels';

const SHORTCUTS: { keys: string[]; k: string }[] = [
  { keys: ['←', '→'], k: 'wrapped.keys.nav' },
  { keys: ['Space'], k: 'wrapped.keys.pause' },
  { keys: ['F'], k: 'wrapped.keys.full' },
  { keys: ['Esc'], k: 'wrapped.keys.exit' },
];

/** The story, large and centred. On a phone it fills the screen; elsewhere it grows to the height of the window over an ambient background. */
export function WrappedView({ year, start }: { year: string | null; start: number }) {
  const { t, locale, person } = useApp();
  const root = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const file = person.status === 'ready' ? person.file : null;
  const keys = useMemo(() => (file ? sortedKeys(file.bundles) : []), [file]);
  const key = file ? (year && file.bundles[year] ? year : (year && keys.find((k) => bundleYear(file.bundles[k] as WrappedBundle) === year)) || (keys.includes(file.current) ? file.current : keys[keys.length - 1])) : undefined;
  const bundle = file && key ? (file.bundles[key] as WrappedBundle) : null;
  const usable = !!bundle && bundle.slides.length >= 2;
  const canFull = typeof document !== 'undefined' && !!document.fullscreenEnabled;

  // The story fills the window in a phone and takes the page title out of the way.
  useEffect(() => { document.documentElement.dataset.view = 'wrapped'; return () => { delete document.documentElement.dataset.view; }; }, []);

  useEffect(() => {
    if (!usable || !slot.current || !root.current || !bundle) return;
    const el = root.current;
    const handle: StoryHandle = mountStory(slot.current, bundle, { t, locale, start });
    // The ambient colour follows the colour of the screen being shown.
    const stage = slot.current.querySelector<HTMLElement>('.stage');
    let shown = '';
    const paint = () => {
      const on = stage?.querySelector<HTMLElement>('.slide.on'); if (!on) return;
      el.style.setProperty('--amb', getComputedStyle(on).getPropertyValue('--bgc').trim());
      // The music follows the screen: each one has its own piece, and the hits go with what its animations do.
      const id = [...on.classList].find((c) => c.startsWith('sl-'))?.slice(3) ?? '';
      if (id && id !== shown) { shown = id; soundtrack.scene(id, planFor(id, shapeOf(on, id))); }
    };
    const click = (e: Event) => { const a = (e.target as HTMLElement).closest('[data-a],.tapl,.tapr,[data-d]'); if (!a) { soundtrack.hit('tap'); return; } if (a.hasAttribute('data-d')) { soundtrack.hit('select'); return; } const k = a.getAttribute('data-a') ?? (a.classList.contains('tapl') ? 'prev' : 'next'); if (k === 'next' || k === 'prev') soundtrack.hit(k); else soundtrack.hit('tap'); };
    slot.current.addEventListener('click', click);
    // The music exists only while the story is open; it sits low under a pause by the person or a detail sheet.
    const playBtn = () => slot.current?.querySelector<HTMLElement>('[data-a="pp"]');
    soundtrack.enter(profileOf(bundle), { duck: () => !!openSheet() || (!!playBtn() && !playBtn()?.hidden && playBtn()?.getAttribute('aria-label') === t('ui.play')) });
    const mo = stage ? new MutationObserver(paint) : null;
    if (stage && mo) { mo.observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'] }); paint(); }
    // The stage takes the height that is left in the window.
    const fit = () => { const top = slot.current!.getBoundingClientRect().top + window.scrollY; const below = (slot.current!.querySelector<HTMLElement>('.ctrl')?.offsetHeight ?? 40) + (slot.current!.querySelector<HTMLElement>('.cap')?.offsetHeight ?? 20) + 40;
      el.style.setProperty('--stage-h', `${Math.max(320, window.innerHeight - (document.fullscreenElement ? 0 : top) - below)}px`); };
    fit(); window.addEventListener('resize', fit);
    const fs = () => { setFull(!!document.fullscreenElement); fit(); };
    document.addEventListener('fullscreenchange', fs);
    slot.current.querySelector<HTMLElement>('.player')?.focus({ preventScroll: true });
    const slotEl = slot.current;
    return () => { slotEl.removeEventListener('click', click); soundtrack.leave(); handle.destroy(); mo?.disconnect(); window.removeEventListener('resize', fit); document.removeEventListener('fullscreenchange', fs); };
  }, [usable, key, locale, start]);

  const toggleFull = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void root.current?.requestFullscreen?.().catch(() => {}); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || tg?.closest('input,select,textarea')) return;
      if (e.key === 'f' || e.key === 'F') { e.preventDefault(); toggleFull(); }
      else if (e.key === ' ' && !tg?.closest('button,a,summary,.player')) { e.preventDefault(); slot.current?.querySelector<HTMLElement>('[data-a="pp"]')?.click(); }
      else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !tg?.closest('.player,button,a,select')) { slot.current?.querySelector<HTMLElement>(`[data-a="${e.key === 'ArrowRight' ? 'next' : 'prev'}"]`)?.click(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (person.status === 'loading') return <div class="container page"><Skeleton lines={5} /></div>;
  if (!file || !bundle) return <div class="container page"><EmptyState icon="alert" title={t('view.empty')} actions={<LinkButton variant="primary" icon="back" href={hrefs.home}>{t('view.back')}</LinkButton>} /></div>;
  const s = bundle.stats;
  const nf = new Intl.NumberFormat(locale);
  return (
    <div class={`stage-page${full ? ' is-full' : ''}`} ref={root}>
      <div class="ambient" aria-hidden="true" />
      <div class="container stage-bar">
        <LinkButton variant="outline" size="sm" icon="back" href={hrefs.home} class="stage-back">{t('view.back')}</LinkButton>
        <h1 class="stage-title">{t('view.title', { name: file.name, period: bundleYear(bundle) })}</h1>
        {keys.length > 1 && <ChipGroup label={t('view.year')} value={key as string} onChange={(k) => { location.hash = hrefs.wrapped(k); }} options={keys.map((k) => ({ value: k, label: bundleYear(file.bundles[k] as WrappedBundle) }))} />}
        {canFull && <Button round variant="outline" icon={full ? 'shrink' : 'expand'} label={t(full ? 'wrapped.exitFull' : 'wrapped.full')} onClick={toggleFull} />}
      </div>
      {!usable && <EmptyState icon="info" title={t('view.empty')} />}
      <div class="stage-layout">
        <aside class="side side-left" aria-label={t('wrapped.keys.title')}>
          <h2 class="eyebrow"><Icon name="keyboard" size={14} /> {t('wrapped.keys.title')}</h2>
          <ul class="keys">{SHORTCUTS.map((x) => <li key={x.k}><span>{x.keys.map((k) => <kbd key={k}>{k}</kbd>)}</span>{t(x.k)}</li>)}</ul>
        </aside>
        <div class="player-slot" ref={slot} />
        <aside class="side side-right" aria-label={t('wrapped.summary')}>
          <h2 class="eyebrow">{t('wrapped.summary')}</h2>
          <dl class="facts">
            <div><dt>{t('slide.commits')}</dt><dd>{nf.format(s['volume.commits'])}</dd></div>
            <div><dt>{t('home.sum.days')}</dt><dd>{nf.format(s['volume.activeDays'])}</dd></div>
            <div><dt>{t('s.streak.days')}</dt><dd>{nf.format(s['streak.longest'])}</dd></div>
            {archetypeName(t, locale, bundle) && <div><dt>{t('slide.archetype')}</dt><dd>{archetypeName(t, locale, bundle)}</dd></div>}
            <div><dt>{t('slide.badges')}</dt><dd>{bundle.profile.badges.length}</dd></div>
          </dl>
        </aside>
      </div>
      <LinkButton round variant="outline" icon="back" label={t('view.back')} href={hrefs.home} class="stage-back-float" />
    </div>
  );
}
