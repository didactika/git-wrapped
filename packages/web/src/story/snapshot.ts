/*
 * Imagen de una pantalla para compartir. Se dibuja una copia de la pantalla en un lienzo vertical fuera de la vista (siempre con
 * la composición vertical, aunque en pantalla esté apaisada) y se rasteriza (render.ts) al tamaño de cada formato.
 * Solo lleva lo que la pantalla muestra, más una marca discreta del sitio. Se renderiza cuando se pide, nunca antes.
 */
import { applyLook, yearLook } from '../look/year';
import { canvasFor, cardFor, FORMATS, type ShareFormat } from './share';
import { fitText, resetFit } from './fit';
import { toPng } from './render';

export interface SnapInput {
  /** La pantalla (`article.slide`) tal como está ahora en el escenario. */
  slide: HTMLElement;
  fmt: ShareFormat;
  /** Texto de la marca. */
  brand: string;
  locale: string;
  /** Devuelve la imagen de un lienzo que no se puede copiar con el DOM (WebGL). */
  grab?: (slide: HTMLElement, canvas: HTMLCanvasElement) => string | null;
}


/** Quita de la copia todo lo que es mando y no contenido (botones de «ver más», aros que invitan a pulsar). */
function clean(clone: HTMLElement): void {
  clone.querySelectorAll('[data-more]').forEach((n) => n.remove());
  clone.querySelectorAll('.cue').forEach((n) => n.classList.remove('cue'));
  clone.classList.remove('prev', 'first'); clone.classList.add('on');
  clone.removeAttribute('aria-label');
  clone.querySelectorAll('[tabindex]').forEach((n) => n.removeAttribute('tabindex'));
}

/** Los números que cuentan hacia su valor se muestran ya terminados. */
function settle(clone: HTMLElement, locale: string): void {
  const nf = new Intl.NumberFormat(locale);
  clone.querySelectorAll<HTMLElement>('[data-count]').forEach((n) => { n.textContent = (n.dataset.pre ?? '') + nf.format(Number(n.dataset.count)) + (n.dataset.suf ?? ''); });
}

/** Los lienzos (globo, póster, confeti, cristal) no se copian con el DOM: se sustituyen por la imagen de lo que muestran. */
function freezeCanvases(live: HTMLElement, clone: HTMLElement, grab?: SnapInput['grab']): void {
  const a = [...live.querySelectorAll('canvas')]; const b = [...clone.querySelectorAll('canvas')];
  b.forEach((cv, i) => {
    const src = a[i]; if (!src) { cv.remove(); return; }
    let url: string | null = null;
    try { url = grab?.(live, src) ?? (src.width > 2 ? src.toDataURL('image/png') : null); } catch { url = null; }
    if (!url) { cv.remove(); return; }
    const img = document.createElement('img'); img.className = `${cv.className} cv`.trim(); img.alt = ''; img.src = url; img.width = src.width; img.height = src.height;
    cv.replaceWith(img);
  });
}

export async function renderSlide(o: SnapInput): Promise<Blob> {
  const cv = canvasFor(o.fmt); const card = cardFor(o.fmt); const out = FORMATS[o.fmt];
  const host = document.createElement('div'); host.className = 'snap-host'; host.setAttribute('aria-hidden', 'true'); host.inert = true;
  const frame = document.createElement('div'); frame.className = 'snap'; frame.dataset.fmt = o.fmt;
  frame.style.width = `${cv.w}px`; frame.style.height = `${cv.h}px`;
  const year = o.slide.closest<HTMLElement>('.story-wrap')?.dataset.year;
  if (year) applyLook(frame, yearLook(Number(year)));
  const st = o.slide.getAttribute('style'); if (st) frame.setAttribute('style', `${frame.getAttribute('style')};${st}`);
  const clone = o.slide.cloneNode(true) as HTMLElement; clean(clone); settle(clone, o.locale);
  const stage = document.createElement('div'); stage.className = 'stage snap-stage'; stage.dataset.mode = 'narrow';
  stage.append(clone);
  if (o.fmt === 'story') {
    stage.style.width = '360px'; stage.style.height = '640px';
    const brand = document.createElement('span'); brand.className = 'snap-brand'; brand.textContent = o.brand; stage.append(brand);
    frame.append(stage);
  } else {
    const bg = document.createElement('div'); bg.className = 'snap-bg'; frame.append(bg);
    const holder = document.createElement('div'); holder.className = 'snap-card';
    holder.style.cssText = `left:${card.x.toFixed(2)}px;top:${card.y.toFixed(2)}px;width:360px;height:640px;transform:scale(${card.scale.toFixed(4)})`;
    stage.style.width = '360px'; stage.style.height = '640px'; holder.append(stage); frame.append(holder);
    const brand = document.createElement('span'); brand.className = 'snap-brand out'; brand.textContent = o.brand; frame.append(brand);
  }
  host.append(frame); document.body.append(host);
  try {
    resetFit(clone); freezeCanvases(o.slide, clone, o.grab);
    await document.fonts?.ready;
    fitText(stage);
    // un cuadro para que el navegador asiente el diseño antes de medir
    await new Promise<void>((r) => requestAnimationFrame(() => r()));
    const blob = await toPng(frame, { width: cv.w, height: cv.h, pixelRatio: out.w / cv.w });
    if (!blob) throw new Error('empty image');
    return blob;
  } finally { host.remove(); }
}
