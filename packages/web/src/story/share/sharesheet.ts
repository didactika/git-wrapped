/*
 * Share sheet of a screen. Same frame as the detail one (side panel on wide screens, bottom sheet on phones).
 * The image is made on opening it (never before) and only in the chosen format; it is kept until closing so the work is not repeated.
 */
import type { TFn } from '@git-wrapped/core';
import {
  FORMAT_ORDER,
  INSTAGRAM_URL,
  NETWORKS,
  capabilities,
  fileName,
  isCancel,
  networkLinks,
  siteUrl,
  type Caps,
  type Network,
  type ShareFormat,
} from './share';
import { h, hostFor, openShell, s, type Shell } from '../shared/sheet';
import type { SnapInput } from './snapshot';

export interface ShareOptions {
  root: HTMLElement;
  t: TFn;
  locale: string;
  reduce: boolean;
  side: boolean;
  /** The live screen and its identifier. */
  slide: HTMLElement;
  slideId: string;
  /** Readable title of the screen and year of the period (for the text that is shared). */
  slideTitle: string;
  year: string;
  /** Palette of the screen (`data-tone`). */
  tone?: string;
  origin?: HTMLElement | null;
  grab?: SnapInput['grab'];
  onClosing?: () => void;
  onClose?: () => void;
}
export interface ShareHandle {
  close(): void;
  readonly isOpen: boolean;
}

const ICONS: Record<string, string> = {
  share: '<path d="M12 16V4M7 8l5-5 5 5M5 13v7h14v-7"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  copy: '<path d="M9 9h11v11H9zM5 15V4h11"/>',
  facebook: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v8h4v-8h3l1-4h-4V8.500c0-.300.200-.500.500-.500z"/>',
  x: '<path d="M4 4l16 16M20 4L4 20"/>',
  linkedin:
    '<path d="M4 9h4v11H4zM6 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM11 9h4v2c1-1.600 2.600-2.400 4.200-2.400C21.600 8.600 22 10.500 22 13v7h-4v-6c0-1.400-.4-2.200-1.800-2.200-1.500 0-2.200 1-2.200 2.400V20h-4z"/>',
  whatsapp:
    '<path d="M3 21l1.600-4.800A8.500 8.500 0 1 1 8 19.400zM9 9c0 3 3 6 6 6l1.500-1.500-2-1-1 .8c-1-.4-1.800-1.200-2.200-2.200l.8-1-1-2z"/>',
  telegram: '<path d="M21 3L3 10.500l6.500 2.500L12 20l3-5zM9.500 13L21 3"/>',
  email: '<path d="M3 6h18v12H3zM3 7l9 6 9-6"/>',
  instagram:
    '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.600"/><path d="M17 7h.01"/>',
  open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  retry: '<path d="M20 11a8 8 0 0 0-14.500-4.500L3 9m0-5v5h5"/>',
};
const FILLED = new Set(['facebook', 'linkedin']);
function icon(name: string): HTMLSpanElement {
  const span = h('span', 'dt-ic');
  const svg = s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  svg.innerHTML = ICONS[name] ?? '';
  if (FILLED.has(name)) svg.setAttribute('data-fill', '');
  span.append(svg);
  return span;
}

let current: ShareHandle | null = null;
let lastFormat: ShareFormat = 'story';

export function openShare(o: ShareOptions): ShareHandle {
  if (current?.isOpen) current.close();
  const { t } = o;
  const host = hostFor(o.root, o.side);
  const cache = new Map<ShareFormat, { blob: Blob; url: string }>();
  const pending = new Map<ShareFormat, Promise<{ blob: Blob; url: string }>>();
  let fmt: ShareFormat = lastFormat;
  let open = true;
  let stamp = 0;
  const probe = typeof File === 'function' ? new File([new Blob(['x'])], 'x.png', { type: 'image/png' }) : null;
  const caps: Caps = capabilities(navigator as never, typeof ClipboardItem !== 'undefined', probe);
  const url = siteUrl(location);
  const text = o.slideTitle
    ? t('share.textSlide', { slide: o.slideTitle, year: o.year })
    : t('share.text', { year: o.year });

  const shell: Shell = openShell({
    host,
    behind: o.root.querySelector<HTMLElement>('.story-main'),
    side: o.side,
    reduce: o.reduce,
    origin: o.origin ?? null,
    fallbackFocus: o.root.querySelector<HTMLElement>('.player'),
    labels: { back: t('d.back'), close: t('d.close') },
    cls: 'sh-layer',
    onClosing: o.onClosing,
    onClose: () => {
      open = false;
      for (const v of cache.values()) URL.revokeObjectURL(v.url);
      cache.clear();
      pending.clear();
      o.onClose?.();
    },
  });
  const { sheet, head: headSlot, scroll } = shell;
  sheet.setAttribute('aria-labelledby', `${sheet.id}-t`);
  shell.layer.dataset.tone = o.tone ?? 'blue';

  // ───── cabecera ─────
  const view = h('div', 'dt-view sh-view');
  const head = h('header', 'dt-head');
  const med = h('span', 'dt-medal');
  med.setAttribute('aria-hidden', 'true');
  const medSvg = s('svg', { viewBox: '0 0 24 24' });
  medSvg.innerHTML = ICONS.share as string;
  med.append(medSvg);
  const txt = h('div', 'dt-ht');
  txt.append(h('p', 'dt-kicker', t('share.kicker')));
  const title = h('h2', 'dt-title', o.slideTitle);
  title.id = `${sheet.id}-t`;
  title.tabIndex = -1;
  txt.append(title);
  head.append(med, txt);

  // ───── vista previa y formato ─────
  const prev = h('section', 'dt-blk sh-prev');
  const frame = h('div', 'sh-frame');
  frame.dataset.fmt = fmt;
  const img = h('img', 'sh-img');
  img.alt = t('share.alt', { slide: o.slideTitle });
  img.hidden = true;
  img.decoding = 'async';
  const skel = h('div', 'sh-skel');
  skel.setAttribute('role', 'status');
  skel.append(h('span', 'sh-spin'), h('span', 'sh-skl', t('share.rendering')));
  const fail = h('div', 'sh-fail');
  fail.hidden = true;
  fail.setAttribute('role', 'alert');
  const failMsg = h('p', '', t('share.err.render'));
  const retry = h('button', 'sh-btn sh-ghost');
  retry.type = 'button';
  retry.append(icon('retry'), h('span', '', t('share.retry')));
  fail.append(failMsg, retry);
  frame.append(img, skel, fail);
  const seg = h('div', 'sh-seg');
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-label', t('share.fmt'));
  const segBtns = FORMAT_ORDER.map((f) => {
    const b = h('button', 'sh-opt');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.dataset.fmt = f;
    b.append(h('b', '', t(`share.fmt.${f}`)), h('small', '', t(`share.fmt.${f}.r`)));
    return b;
  });
  seg.append(...segBtns);
  prev.append(frame, seg);

  // ───── acciones ─────
  const acts = h('section', 'dt-blk sh-acts');
  const btn = (name: string, label: string, primary = false): HTMLButtonElement => {
    const b = h('button', `sh-btn${primary ? ' sh-primary' : ''}`);
    b.type = 'button';
    b.append(icon(name), h('span', '', label));
    return b;
  };
  const bNative = btn('share', t('share.native'), true);
  bNative.hidden = !caps.nativeFiles;
  const bDown = btn('download', t('share.download'), !caps.nativeFiles);
  const bCopy = btn('copy', t('share.copy'));
  bCopy.hidden = !caps.copyImage;
  acts.append(bNative, bDown, bCopy);
  const status = h('p', 'sh-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  // ───── redes ─────
  const nets = h('section', 'dt-blk sh-nets');
  nets.append(h('h3', 'dt-h3', t('share.networks')));
  const grid = h('div', 'sh-grid');
  const links = networkLinks(text, url, t('share.subject', { year: o.year }));
  for (const n of NETWORKS) {
    const a = h('a', `sh-net sh-${n}`);
    a.href = links[n as Network];
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.append(icon(n), h('span', '', t(`share.net.${n}`)));
    if (n === 'email') a.removeAttribute('target');
    grid.append(a);
  }
  nets.append(grid, h('p', 'sh-note', t('share.networks.note')));

  // ───── Instagram ─────
  const ig = h('section', 'dt-blk sh-ig');
  ig.append(h('h3', 'dt-h3', t('share.ig.title')));
  const igCard = h('div', 'sh-igcard');
  igCard.append(h('p', 'sh-note', t('share.ig.text')));
  const igRow = h('div', 'sh-igrow');
  const igNative = btn('instagram', t('share.ig.native'), true);
  igNative.hidden = !caps.nativeFiles;
  const igDown = btn('download', t('share.ig.step1'));
  igDown.hidden = caps.nativeFiles;
  const igOpen = h('a', 'sh-btn');
  igOpen.href = INSTAGRAM_URL;
  igOpen.target = '_blank';
  igOpen.rel = 'noopener noreferrer';
  igOpen.hidden = caps.nativeFiles;
  igOpen.append(icon('instagram'), h('span', '', t('share.ig.step2')), icon('open'));
  igRow.append(igNative, igDown, igOpen);
  igCard.append(igRow);
  ig.append(igCard);

  view.append(prev, acts, status, nets, ig);
  headSlot.replaceChildren(head);
  scroll.replaceChildren(view);
  shell.live.textContent = o.slideTitle;

  // ───── imagen ─────
  const say = (msg: string, bad = false): void => {
    status.textContent = msg;
    status.classList.toggle('bad', bad);
  };
  const mark = (): void => {
    frame.dataset.fmt = fmt;
    segBtns.forEach((b) => {
      const on = b.dataset.fmt === fmt;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
      b.classList.toggle('on', on);
    });
  };

  function ensure(f: ShareFormat): Promise<{ blob: Blob; url: string }> {
    const hit = cache.get(f);
    if (hit) return Promise.resolve(hit);
    let p = pending.get(f);
    if (!p) {
      p = import('./snapshot')
        .then((m) =>
          m.renderSlide({
            slide: o.slide,
            fmt: f,
            brand: `${t('share.brand')} · ${location.host}`,
            locale: o.locale,
            grab: o.grab,
          }),
        )
        .then((blob) => {
          const v = { blob, url: URL.createObjectURL(blob) };
          if (!open) {
            URL.revokeObjectURL(v.url);
            return v;
          }
          cache.set(f, v);
          return v;
        })
        .finally(() => pending.delete(f));
      pending.set(f, p);
    }
    return p;
  }
  function show(): void {
    const mine = ++stamp;
    mark();
    const hit = cache.get(fmt);
    fail.hidden = true;
    if (hit) {
      img.src = hit.url;
      img.hidden = false;
      skel.hidden = true;
      return;
    }
    img.hidden = true;
    skel.hidden = false;
    ensure(fmt)
      .then((v) => {
        if (mine !== stamp || !open) return;
        img.src = v.url;
        img.hidden = false;
        skel.hidden = true;
      })
      .catch(() => {
        if (mine !== stamp || !open) return;
        skel.hidden = true;
        fail.hidden = false;
        failMsg.textContent = t('share.err.render');
      });
  }
  const pick = (f: ShareFormat): void => {
    if (f === fmt) return;
    fmt = f;
    lastFormat = f;
    say('');
    show();
  };
  seg.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-fmt]');
    if (b?.dataset.fmt) pick(b.dataset.fmt as ShareFormat);
  });
  seg.addEventListener('keydown', (e) => {
    const i = FORMAT_ORDER.indexOf(fmt);
    let to = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (i + 1) % FORMAT_ORDER.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (i + FORMAT_ORDER.length - 1) % FORMAT_ORDER.length;
    if (to < 0) return;
    e.preventDefault();
    e.stopPropagation();
    pick(FORMAT_ORDER[to] as ShareFormat);
    segBtns[to]?.focus();
  });
  retry.addEventListener('click', show);

  // ───── acciones ─────
  const busy = (b: HTMLButtonElement, on: boolean): void => {
    b.disabled = on;
    b.classList.toggle('busy', on);
  };
  const file = async (): Promise<File> => {
    const v = await ensure(fmt);
    return new File([v.blob], fileName(o.slideId, o.year, fmt), { type: 'image/png' });
  };
  async function download(): Promise<void> {
    const v = await ensure(fmt);
    const a = document.createElement('a');
    a.href = v.url;
    a.download = fileName(o.slideId, o.year, fmt);
    a.rel = 'noopener';
    document.body.append(a);
    a.click();
    a.remove();
    say(t('share.downloaded'));
  }
  async function native(): Promise<void> {
    try {
      const f = await file();
      const data = { files: [f], title: t('share.brand'), text: `${text} ${url}` };
      if (!(navigator as Navigator & { canShare?: (d: unknown) => boolean }).canShare?.(data)) {
        say(t('share.err.nofiles'), true);
        return;
      }
      await navigator.share(data);
    } catch (e) {
      if (!isCancel(e)) say(t('share.err.share'), true);
    }
  }
  async function copy(): Promise<void> {
    try {
      const item = new ClipboardItem({ 'image/png': ensure(fmt).then((v) => v.blob) });
      await navigator.clipboard.write([item]);
      say(t('share.copied'));
    } catch (e) {
      say(isCancel(e) ? '' : t('share.err.copy'), true);
    }
  }
  const run = (b: HTMLButtonElement, fn: () => Promise<void>) => async (): Promise<void> => {
    busy(b, true);
    try {
      await fn();
    } catch {
      say(t('share.err.render'), true);
    } finally {
      busy(b, false);
    }
  };
  bNative.addEventListener('click', run(bNative, native));
  igNative.addEventListener('click', run(igNative, native));
  bDown.addEventListener('click', run(bDown, download));
  igDown.addEventListener('click', run(igDown, download));
  bCopy.addEventListener('click', run(bCopy, copy));

  show();
  shell.sheet.focus({ preventScroll: true });
  requestAnimationFrame(() => {
    if (open) title.focus({ preventScroll: true });
  });

  const handle: ShareHandle = {
    close: shell.close,
    get isOpen() {
      return shell.isOpen;
    },
  };
  current = handle;
  return handle;
}
