import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { WrappedBundle } from '@git-wrapped/core';
import { describe as shapeOf, planFor } from '../../audio/engine/choreo';
import { profileOf } from '../../audio/cues';
import { soundtrack } from '../../audio/engine/soundtrack';
import { useApp } from '../../app/ctx';
import { hrefs } from '../../app/route';
import { openSheet } from '../../story/detail/detail';
import { loadDesign, lookOf, lookYear, type DesignModule } from '../../story/designs';
import { mountStory, type StoryHandle } from '../../story/engine/engine';
import { Badge, Button, ChipGroup, EmptyState, LinkButton, Skeleton } from '../../ui/kit';
import { bundleYear } from '../../ui/labels';
import { publishedYears, useYear } from '../../data/years';
import { loadRetrying } from './load-retry';

/** The story. On a phone it fills the screen; from 900 px it is a wide stage over an ambient background, with its screens below and a side panel that opens next to it. */
export function WrappedView({ year, start }: { year: string | null; start: number }) {
  const { t, locale, person, cfg } = useApp();
  const root = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const file = person.status === 'ready' ? person.file : null;
  const years = useMemo(() => (file ? publishedYears(file) : []), [file]);
  const keys = useMemo(() => years.map((y) => y.key), [years]);
  const key = file
    ? year && keys.includes(year)
      ? year
      : (years.find((y) => y.year === year)?.key ??
        (keys.includes(file.current) ? file.current : keys[keys.length - 1]))
    : undefined;
  // A year that is not published, which an administrator looks at before enabling it: only their own file lists it.
  const preview = year && file && !keys.includes(year) ? file.light?.preview?.find((r) => r.key === year) : undefined;
  const own = useYear(file, preview ? undefined : key);
  const [seen, setSeen] = useState<{ file: string; bundle: WrappedBundle | null } | null>(null);
  useEffect(() => {
    if (!preview || !file?.loadPreview) return;
    let live = true;
    void file.loadPreview(preview).then(
      (b) => live && setSeen({ file: preview.file, bundle: b }),
      () => live && setSeen({ file: preview.file, bundle: null }),
    );
    return () => {
      live = false;
    };
  }, [preview?.file, file]);
  const loading = preview ? !!file?.loadPreview && seen?.file !== preview.file : own.loading;
  const bundle = preview ? (seen?.file === preview.file ? seen.bundle : null) : own.bundle;
  const shownKey = preview ? preview.key : key;
  // The look of the year; its design is downloaded before the story starts. A demo or development site may ask for another.
  const forced = cfg.demo || import.meta.env.DEV ? new URLSearchParams(location.search).get('design') : null;
  // A preview wears what its year was dealt, which only the administrator's own file tells.
  const chosen =
    bundle && preview?.design ? { ...cfg.designs, [lookYear(bundle.period.end)]: preview.design } : cfg.designs;
  const look = bundle ? lookOf(lookYear(bundle.period.end), chosen, forced) : null;
  const [drawn, setDrawn] = useState<{ id: string; design: DesignModule } | null>(null);
  // The design whose chunk could not be downloaded.
  const [undrawn, setUndrawn] = useState<string | null>(null);
  useEffect(() => {
    if (!look) return;
    const { id } = look.meta;
    let live = true;
    setUndrawn(null);
    void loadRetrying(() => loadDesign(id)).then(
      (design) => live && setDrawn({ id, design }),
      () => live && setUndrawn(id),
    );
    return () => {
      live = false;
    };
  }, [look?.meta.id]);
  const usable = !!bundle && bundle.slides.length >= 2;
  // With no year published there is no story to open: the cover says when there will be one.
  const none = !!file && !years.length && !preview;
  useEffect(() => {
    if (none) location.replace(hrefs.home);
  }, [none]);
  const canFull = typeof document !== 'undefined' && !!document.fullscreenEnabled;

  // The story fills the window in a phone and takes the page title out of the way.
  useEffect(() => {
    document.documentElement.dataset.view = 'wrapped';
    return () => {
      delete document.documentElement.dataset.view;
    };
  }, []);

  useEffect(() => {
    if (!usable || !slot.current || !root.current || !bundle || !look || drawn?.id !== look.meta.id) return;
    const el = root.current;
    const handle: StoryHandle = mountStory(slot.current, bundle, {
      t,
      locale,
      start,
      seconds: cfg.slideSeconds,
      look,
      design: drawn.design,
      exit: hrefs.home,
    });
    // The ambient colour follows the colour of the screen being shown.
    const stage = slot.current.querySelector<HTMLElement>('.stage');
    let shown = '';
    const paint = () => {
      const on = stage?.querySelector<HTMLElement>('.slide.on');
      if (!on) return;
      el.style.setProperty('--amb', getComputedStyle(on).getPropertyValue('--bgc').trim());
      // The music follows the screen: each one has its own piece, and the hits go with what its animations do.
      const id = [...on.classList].find((c) => c.startsWith('sl-'))?.slice(3) ?? '';
      if (id && id !== shown) {
        shown = id;
        soundtrack.scene(id, planFor(id, shapeOf(on, id)));
      }
    };
    const click = (e: Event) => {
      const a = (e.target as HTMLElement).closest('[data-a],[data-d]');
      if (!a) {
        soundtrack.hit('tap');
        return;
      }
      if (a.hasAttribute('data-d')) {
        soundtrack.hit('select');
        return;
      }
      const k = a.getAttribute('data-a');
      if (k === 'next' || k === 'prev') soundtrack.hit(k);
      else soundtrack.hit('tap');
    };
    slot.current.addEventListener('click', click);
    // The music exists only while the story is open; it sits low under a pause by the person or a detail sheet.
    const playBtn = () => slot.current?.querySelector<HTMLElement>('[data-a="pp"]');
    soundtrack.enter(
      { ...profileOf(bundle), score: drawn.design.music },
      {
        duck: () =>
          !!openSheet() ||
          (!!playBtn() && !playBtn()?.hidden && playBtn()?.getAttribute('aria-label') === t('ui.play')),
      },
    );
    const mo = stage ? new MutationObserver(paint) : null;
    if (stage && mo) {
      mo.observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'] });
      paint();
    }
    const fs = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fs);
    slot.current.querySelector<HTMLElement>('.player')?.focus({ preventScroll: true });
    const slotEl = slot.current;
    return () => {
      slotEl.removeEventListener('click', click);
      soundtrack.leave();
      handle.destroy();
      mo?.disconnect();
      document.removeEventListener('fullscreenchange', fs);
    };
  }, [usable, shownKey, locale, start, cfg.slideSeconds, drawn]);

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.().catch(() => {});
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || tg?.closest('input,select,textarea')) return;
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFull();
      } else if (e.key === ' ' && !tg?.closest('button,a,summary,.player,.dt-layer')) {
        e.preventDefault();
        slot.current?.querySelector<HTMLElement>('[data-a="pp"]')?.click();
      } else if (
        (e.key === 'ArrowRight' || e.key === 'ArrowLeft') &&
        !tg?.closest('.player,button,a,select,.dt-layer')
      ) {
        slot.current?.querySelector<HTMLElement>(`[data-a="${e.key === 'ArrowRight' ? 'next' : 'prev'}"]`)?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (person.status === 'loading' || loading)
    return (
      <div class="container page">
        <Skeleton lines={5} />
      </div>
    );
  if (none) return null;
  // A file, a year or a design that could not be read is not a Wrapped with too little data.
  if (person.status === 'error' || own.failed || (!!look && undrawn === look.meta.id))
    return (
      <div class="container page">
        <EmptyState
          icon="alert"
          title={t('home.error.title')}
          actions={
            <LinkButton variant="primary" icon="back" href={hrefs.home}>
              {t('view.back')}
            </LinkButton>
          }
        >
          {t('home.error.text')}
        </EmptyState>
      </div>
    );
  if (!file || !bundle)
    return (
      <div class="container page">
        <EmptyState
          icon="alert"
          title={t('view.empty')}
          actions={
            <LinkButton variant="primary" icon="back" href={hrefs.home}>
              {t('view.back')}
            </LinkButton>
          }
        />
      </div>
    );
  return (
    <div class={`stage-page${full ? ' is-full' : ''}`} ref={root}>
      <div class="ambient" aria-hidden="true" />
      <div class="container stage-bar">
        <LinkButton variant="outline" size="sm" icon="back" href={hrefs.home} class="stage-back">
          {t('view.back')}
        </LinkButton>
        <h1 class="stage-title">{t('view.title', { name: file.name, period: bundleYear(bundle) })}</h1>
        {preview && <Badge tone="warning">{t('view.preview')}</Badge>}
        {keys.length > 1 && !preview && (
          <ChipGroup
            label={t('view.year')}
            value={key as string}
            onChange={(k) => {
              location.hash = hrefs.wrapped(k);
            }}
            options={years.map((y) => ({ value: y.key, label: y.year }))}
          />
        )}
        {canFull && (
          <Button
            round
            variant="outline"
            icon={full ? 'shrink' : 'expand'}
            label={t(full ? 'wrapped.exitFull' : 'wrapped.full')}
            onClick={toggleFull}
          />
        )}
      </div>
      {!usable && <EmptyState icon="info" title={t('view.empty')} />}
      <div class="stage-layout">
        <div class="player-slot" ref={slot} />
      </div>
      {/* for a phone with no story on the screen: the story draws its own cross */}
      <LinkButton
        round
        variant="outline"
        icon="close"
        label={t('view.back')}
        href={hrefs.home}
        class="stage-back-float"
      />
    </div>
  );
}
