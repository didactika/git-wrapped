/*
 * Image of a screen for sharing. A copy of the screen is drawn on an off-screen upright canvas (always with
 * the upright composition, even if it is landscape on screen) and rasterised (render.ts) at the size of each format.
 * It only carries what the screen shows, plus a discreet mark of the site. Rendered when asked for, never before.
 */
import { canvasFor, cardFor, FORMATS, type ShareFormat } from './share';
import { fitText, resetFit } from '../layout/fit';
import { toPng } from './render';
import { numberFmt } from '../../features/admin/shared/format';

export interface SnapInput {
  /** The screen (`article.slide`) as it is on the stage right now. */
  slide: HTMLElement;
  fmt: ShareFormat;
  /** Text of the brand mark. */
  brand: string;
  locale: string;
  /** Returns the image of a canvas that cannot be copied with the DOM (WebGL). */
  grab?: (slide: HTMLElement, canvas: HTMLCanvasElement) => string | null;
}

/** Removes from the copy everything that is a control and not content ("see more" buttons, rings that invite to press). */
function clean(clone: HTMLElement): void {
  clone.querySelectorAll('[data-more]').forEach((n) => n.remove());
  clone.querySelectorAll('.cue').forEach((n) => n.classList.remove('cue'));
  clone.classList.remove('prev', 'first');
  clone.classList.add('on');
  clone.removeAttribute('aria-label');
  clone.querySelectorAll('[tabindex]').forEach((n) => n.removeAttribute('tabindex'));
}

/** Numbers that count up to their value are shown finished. */
function settle(clone: HTMLElement, locale: string): void {
  const nf = numberFmt(locale);
  clone.querySelectorAll<HTMLElement>('[data-count]').forEach((n) => {
    n.textContent = (n.dataset.pre ?? '') + nf.format(Number(n.dataset.count)) + (n.dataset.suf ?? '');
  });
}

/** Canvases (globe, poster, confetti) are not copied with the DOM: they are replaced by the image of what they show. */
function freezeCanvases(live: HTMLElement, clone: HTMLElement, grab?: SnapInput['grab']): void {
  const a = [...live.querySelectorAll('canvas')];
  const b = [...clone.querySelectorAll('canvas')];
  b.forEach((cv, i) => {
    const src = a[i];
    if (!src) {
      cv.remove();
      return;
    }
    let url: string | null = null;
    try {
      url = grab?.(live, src) ?? (src.width > 2 ? src.toDataURL('image/png') : null);
    } catch {
      url = null;
    }
    if (!url) {
      cv.remove();
      return;
    }
    const img = document.createElement('img');
    img.className = `${cv.className} cv`.trim();
    img.alt = '';
    img.src = url;
    img.width = src.width;
    img.height = src.height;
    cv.replaceWith(img);
  });
}

export async function renderSlide(o: SnapInput): Promise<Blob> {
  const cv = canvasFor(o.fmt);
  const card = cardFor(o.fmt);
  const out = FORMATS[o.fmt];
  const host = document.createElement('div');
  host.className = 'snap-host';
  host.setAttribute('aria-hidden', 'true');
  host.inert = true;
  const frame = document.createElement('div');
  frame.className = 'snap';
  frame.dataset.fmt = o.fmt;
  frame.style.width = `${cv.w}px`;
  frame.style.height = `${cv.h}px`;
  // The image wears what the story wears: the design of the year and its colours.
  const wrap = o.slide.closest<HTMLElement>('.story-wrap');
  for (const [k, v] of Object.entries(wrap?.dataset ?? {})) if (k !== 'mode') frame.dataset[k] = v;
  const st = [wrap?.getAttribute('style'), o.slide.getAttribute('style')].filter(Boolean).join(';');
  if (st) frame.setAttribute('style', `${frame.getAttribute('style')};${st}`);
  const clone = o.slide.cloneNode(true) as HTMLElement;
  clean(clone);
  settle(clone, o.locale);
  const stage = document.createElement('div');
  stage.className = 'stage snap-stage';
  stage.dataset.mode = 'narrow';
  stage.append(clone);
  if (o.fmt === 'story') {
    stage.style.width = `${card.w}px`;
    stage.style.height = `${card.h}px`;
    const brand = document.createElement('span');
    brand.className = 'snap-brand';
    brand.textContent = o.brand;
    frame.append(stage, brand);
  } else {
    const bg = document.createElement('div');
    bg.className = 'snap-bg';
    frame.append(bg);
    const holder = document.createElement('div');
    holder.className = 'snap-card';
    holder.style.cssText = `left:${card.x.toFixed(2)}px;top:${card.y.toFixed(2)}px;width:360px;height:640px;transform:scale(${card.scale.toFixed(4)})`;
    stage.style.width = '360px';
    stage.style.height = '640px';
    holder.append(stage);
    frame.append(holder);
    const brand = document.createElement('span');
    brand.className = 'snap-brand out';
    brand.textContent = o.brand;
    frame.append(brand);
  }
  host.append(frame);
  document.body.append(host);
  try {
    resetFit(clone);
    freezeCanvases(o.slide, clone, o.grab);
    await document.fonts?.ready;
    fitText(stage);
    // a frame for the browser to settle the layout before measuring
    await new Promise<void>((r) => requestAnimationFrame(() => r()));
    const blob = await toPng(frame, { width: cv.w, height: cv.h, pixelRatio: out.w / cv.w });
    if (!blob) throw new Error('empty image');
    return blob;
  } finally {
    host.remove();
  }
}
