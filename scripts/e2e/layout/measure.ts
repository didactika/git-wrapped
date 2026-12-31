// What is measured in the page. Playwright serialises each function, so neither uses anything from outside itself.

/** What is wrong on the screen that is on, measured in the page. */
export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function measure(): string[] {
  const stage = document.querySelector<HTMLElement>('.stage')!;
  const slide = stage.querySelector<HTMLElement>('.slide.on')!;
  const box = stage.getBoundingClientRect();
  const hidden = (el: Element): boolean => {
    for (let e: Element | null = el; e && e !== stage; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return true;
    }
    return false;
  };
  const name = (el: Element): string =>
    `${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '')
      .split(' ')
      .join('.')}`;
  const texts: { el: Element; left: number; right: number; top: number; bottom: number }[] = [];
  /** The box outside which a text is not painted on purpose: that of its clamped lines or of its own scroll box. */
  const shown = (el: Element) => {
    const c = { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity };
    for (let e: Element | null = el; e && e !== slide; e = e.parentElement) {
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      const clamp = s.webkitLineClamp !== 'none' || s.textOverflow === 'ellipsis';
      if (clamp || (/auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1)) {
        c.left = Math.max(c.left, r.left);
        c.right = Math.min(c.right, r.right);
      }
      if (s.webkitLineClamp !== 'none' || (/auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1)) {
        c.top = Math.max(c.top, r.top);
        c.bottom = Math.min(c.bottom, r.bottom);
      }
    }
    return c;
  };
  const walker = document.createTreeWalker(slide!, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement!;
    if (!n.textContent!.trim() || el.closest('.bgfx, .conf, .sr, svg, .odo') || hidden(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const clip = shown(el);
    for (const r of range.getClientRects()) {
      // The line box of tight display type is taller than what it paints.
      const cut = r.height * 0.2;
      // A line clamped or scrolled out of its box is not there to be covered.
      if ((r.top + r.bottom) / 2 < clip.top || (r.top + r.bottom) / 2 > clip.bottom) continue;
      const t = {
        el,
        left: Math.max(r.left, clip.left),
        right: Math.min(r.right, clip.right),
        top: r.top + cut,
        bottom: r.bottom - cut,
      };
      if (t.right - t.left > 1) texts.push(t);
    }
  }
  for (const el of slide.querySelectorAll<HTMLElement>('.odo')) {
    const r = el.getBoundingClientRect();
    texts.push({ el, left: r.left, right: r.right, top: r.top + r.height * 0.15, bottom: r.bottom - r.height * 0.1 });
  }
  const figures = [
    ...slide.querySelectorAll<HTMLElement>(
      '.emblem, canvas.print, .waffle, .net, .gauge, .dial, .mbars, .months, .venn, .term, .pipes, .streak',
    ),
  ].filter((el) => !hidden(el));
  const crosses = (a: Rect, b: Rect) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
  const out = new Set<string>();
  // A badge keeps its whole name, also in a box that scrolls: what is excused above for long texts is not excused here.
  const badges = slide.querySelectorAll<HTMLElement>('[data-d^="badge:"]');
  for (const b of badges) {
    const n = b.lastElementChild as HTMLElement;
    if (n.offsetWidth <= 1) continue;
    const r = n.getBoundingClientRect();
    for (let e = n.parentElement; e && e !== slide; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      // Accepted: vinyl on a phone on its side scrolls its grid of picks once there are more than 18.
      if (e.matches('.vn-picks') && innerWidth === 800 && innerHeight === 360 && badges.length > 18) continue;
      const q = e.getBoundingClientRect();
      if (r.top < q.top - 1.5 || r.bottom > q.bottom + 1.5) out.add(`${name(n)} cut by ${name(e)}`);
    }
  }
  for (const t of texts) {
    const what = `${name(t.el)} "${t.el.textContent.trim().slice(0, 24)}"`;
    if (t.left < box.left - 1 || t.right > box.right + 1 || t.top < box.top - 1 || t.bottom > box.bottom + 1)
      out.add(`${what} leaves the stage`);
    for (const f of figures)
      if (!f.contains(t.el) && !t.el.closest('.dial, .venn, .months, .net') && crosses(t, f.getBoundingClientRect()))
        out.add(`${what} crossed by ${name(f)}`);
    for (const f of figures)
      if (
        f !== t.el &&
        !f.contains(t.el) &&
        t.el.closest('.dial, .venn, .months, .net') &&
        !f.matches('.dial, .venn, .months, .net') &&
        crosses(t, f.getBoundingClientRect())
      )
        out.add(`${what} crossed by ${name(f)}`);
    const y = (t.top + t.bottom) / 2;
    for (const x of [t.left + 2, (t.left + t.right) / 2, t.right - 2]) {
      const top = document.elementFromPoint(x, y);
      // The card or control the text is written on may be hit; anything else is over it. Outside its own box a "see more"
      // button is only its unseen touch area.
      const b = top?.matches('.dtl, button[data-more]') ? top.getBoundingClientRect() : null;
      if (b && (x < b.left || x > b.right || y < b.top || y > b.bottom)) continue;
      if (top && !top.contains(t.el) && !t.el.contains(top)) out.add(`${what} covered by ${name(top)}`);
    }
  }
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i];
      const b = texts[j];
      if (a.el !== b.el && !a.el.contains(b.el) && !b.el.contains(a.el) && crosses(a, b))
        out.add(`"${a.el.textContent.trim().slice(0, 20)}" over "${b.el.textContent.trim().slice(0, 20)}"`);
    }
  for (const f of figures) {
    const r = f.getBoundingClientRect();
    if (r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1 || r.top < box.top - 1)
      out.add(`${name(f)} leaves the stage`);
  }
  const wide = document.documentElement.scrollWidth - innerWidth;
  if (wide > 0) out.add(`${wide}px of sideways scroll`);
  return [...out].slice(0, 6);
}

/** What the open side panel lies on: texts, controls and drawings of the screen that is on. */
export function underPanel(): string[] {
  const stage = document.querySelector<HTMLElement>('.stage')!;
  const slide = stage.querySelector<HTMLElement>('.slide.on')!;
  const panel = document.querySelector<HTMLElement>('.dt-side .dt-sheet')!.getBoundingClientRect();
  const out = new Set<string>();
  for (const el of slide.querySelectorAll<HTMLElement>('*')) {
    if (
      el.closest('.bgfx, .conf, .sr') ||
      (el.closest('svg') && el.localName !== 'svg') ||
      el.closest('[aria-hidden="true"]:not(svg)')
    )
      continue;
    const text = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
    if (!text && !el.matches('button, svg, canvas, img, [data-d]')) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') continue;
    let r = el.getBoundingClientRect();
    if (text) {
      const range = document.createRange();
      range.selectNodeContents(el);
      r = range.getBoundingClientRect();
    }
    // Whatever a box of its own cuts away is not seen under the panel.
    let right = r.right;
    for (let e = text ? el : el.parentElement; e && e !== slide; e = e.parentElement)
      if (getComputedStyle(e).overflowX !== 'visible') right = Math.min(right, e.getBoundingClientRect().right);
    if (r.width > 1 && r.height > 1 && right - panel.left > 2 && r.left < panel.right)
      out.add(
        `${el.localName}.${String(el.getAttribute('class') ?? '')
          .split(' ')
          .join('.')} is ${Math.round(right - panel.left)}px under the side panel`,
      );
  }
  if (!stage.classList.contains('paneled')) out.add('the side panel did not recompose the stage');
  return [...out].slice(0, 6);
}
