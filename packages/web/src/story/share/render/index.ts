/*
 * Rasterises a fragment of the DOM to PNG within the security policy of the site. The fragment is copied with the computed
 * styles set on each element, embedded in an SVG with <foreignObject> as a `data:` image and drawn on a canvas.
 * No <style> in the document, no <base>, iframes or eval: the styles travel inside the SVG (which is only an image).
 * The only requests are those for the site's own fonts (`connect-src 'self'`).
 */

import { NS_HTML, copyTree, type Walk } from './copy-tree';
import { CELL, fontCss, fontsArrived, probes } from './fonts';

export { probeChar, rangeHas } from './fonts';

export interface RenderOptions {
  width: number;
  height: number;
  pixelRatio: number;
}

/** Draws `node` (already placed and sized) into a PNG of `width × pixelRatio` by `height × pixelRatio`. */
export async function toPng(node: HTMLElement, o: RenderOptions): Promise<Blob> {
  const walk: Walk = { families: new Set(), chars: new Set(), counters: new Map() };
  const clone = copyTree(node, walk) as HTMLElement;
  clone.setAttribute('xmlns', NS_HTML);
  const { css, faces } = await fontCss(walk.families, walk.chars);
  const st = document.createElementNS(NS_HTML, 'style');
  st.textContent = css;
  clone.prepend(st);
  const serial = new XMLSerializer();
  const xhtml = serial.serializeToString(clone);
  const W = o.width;
  const H = o.height;
  const px = o.pixelRatio;
  const safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
  const cols = Math.floor(W / CELL);
  const below = safari ? Math.ceil(faces.length / cols) * CELL : 0;
  const strip = below ? serial.serializeToString(probes(faces, cols)) : '';
  // The image keeps the size it was laid out at and is enlarged when drawn, which draws it anew, sharp. WebKit does not apply a
  // `viewBox` to what is positioned or composited inside a <foreignObject>: it came out at a third of the picture.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H + below}"><foreignObject x="0" y="0" width="${W}" height="${H + below}">${xhtml}${strip}</foreignObject></svg>`;
  const img = new Image();
  img.decoding = 'sync';
  const loaded = new Promise<void>((ok, no) => {
    img.onload = () => ok();
    img.onerror = () => no(new Error('svg image failed'));
  });
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await loaded;
  const draw = async (): Promise<Blob> => {
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * px);
    cv.height = Math.round(H * px);
    const g = cv.getContext('2d');
    if (!g) throw new Error('no canvas');
    g.drawImage(img, 0, 0, cv.width, Math.round((H + below) * px));
    return await new Promise<Blob>((ok, no) =>
      cv.toBlob((b) => (b ? ok(b) : no(new Error('empty image'))), 'image/png'),
    );
  };
  // Safari starts loading the fonts and images of an SVG on the first draw: it is drawn once for nothing, and the fonts are waited for.
  if (safari) {
    await draw();
    if (faces.length) await fontsArrived(img, faces.length, cols, H);
  }
  return draw();
}
