/**
 * Large text, or a word marked `.fit1`, that must fit on one line: it is reduced (in cqw, so it keeps scaling with its box) just enough.
 * The box is the pane (`.pane`) of the screen in landscape and the whole stage upright.
 */
export const FIT = '.mega,.h2,.arch,.say,.huge,.unit,.fit1';

export function fitText(stage: HTMLElement, root: ParentNode = stage): void {
  const cqOf = (el: HTMLElement): number => {
    const pane = el.closest<HTMLElement>('.pane');
    return (
      (pane && pane.clientWidth > 0 && getComputedStyle(pane).containerType !== 'normal'
        ? pane.clientWidth
        : stage.clientWidth) / 100
    );
  };
  root.querySelectorAll<HTMLElement>(FIT).forEach((el) => {
    const cq = cqOf(el);
    if (!cq) return;
    el.dataset.fs0 ??= el.style.fontSize;
    el.style.fontSize = el.dataset.fs0;
    // A marked word loses letters to a single pixel too many; large texts are allowed that pixel.
    const slack = el.classList.contains('fit1') ? 0 : 1;
    // Measured again after reducing: a face with optical sizes draws its letters wider as they get smaller.
    for (let pass = 0; pass < 3; pass++) {
      let ratio = 1;
      for (const n of [el, ...el.querySelectorAll<HTMLElement>('.rv')])
        if (n.clientWidth > 0 && n.scrollWidth > n.clientWidth + slack)
          ratio = Math.min(ratio, n.clientWidth / n.scrollWidth);
      if (ratio === 1) return;
      el.style.fontSize = `${((parseFloat(getComputedStyle(el).fontSize) * ratio * 0.97) / cq).toFixed(2)}cqw`;
    }
  });
  // After the texts: the height a headline takes is what is left for the badges.
  fitGrid(root);
}

/** The grids of badges of the designs: each one shows every badge of the person, without scrolling. */
export const BADGE_GRIDS =
  '.badges,.ar-shelf,.bp-parts,.bo-seeds,.cos-medals,.po-stamps,.tm-shelf,.tr-stations,.vn-picks';
/** Sizes on screen, px: a mark is not made smaller than this, nor is a column narrower than a name or a finger asks for. */
const MARK_MIN = 24;
const NAMED_COL = 64;
const BARE_COL = 36;

/** Whether a finger can press the badge. */
const tappable = (cell: HTMLElement): boolean => {
  const r = cell.getBoundingClientRect();
  return Math.min(r.width, r.height) >= MARK_MIN;
};

/** Whether the element is drawn at all: some designs leave out the marks of a large collection. */
const drawn = (el: Element): boolean => {
  const r = el.getBoundingClientRect();
  return r.width > 0 || r.height > 0;
};

/** What the screen writes after the box of badges: the note at its foot. */
function after(grid: HTMLElement, slide: HTMLElement): Element[] {
  const out: Element[] = [];
  for (let e: Element | null = grid; e && e !== slide; e = e.parentElement) {
    for (let n = e.nextElementSibling; n; n = n.nextElementSibling) {
      // Upright, the panes of a screen have no box of their own: what they hold stands in the screen.
      const { display, position } = getComputedStyle(n);
      for (const el of display === 'contents' ? [...n.children] : [n])
        if (!['absolute', 'fixed'].includes(position) && drawn(el)) out.push(el);
    }
  }
  return out;
}

/** Whether every badge of the grid can be pressed and its mark and name are seen whole: nothing cut by a box around it, and no box that scrolls. */
function fits(grid: HTMLElement, cells: HTMLElement[], bare: boolean): boolean {
  if (grid.scrollHeight > grid.clientHeight + 1 && getComputedStyle(grid).overflowY !== 'visible') return false;
  const slide = grid.closest<HTMLElement>('.slide') ?? grid;
  const boxes: DOMRect[] = [];
  for (let e: HTMLElement | null = grid; e && e !== slide; e = e.parentElement)
    if (getComputedStyle(e).overflowY !== 'visible') boxes.push(e.getBoundingClientRect());
  // Nor may it spill out of the pane it was given, over the heading of the screen.
  boxes.push(slide.getBoundingClientRect(), (grid.parentElement ?? slide).getBoundingClientRect());
  const within = (r: DOMRect, q: DOMRect, by: number): boolean =>
    r.top >= q.top - by && r.bottom <= q.bottom + by && r.left >= q.left - by && r.right <= q.right + by;
  // A box that grows with its badges pushes the note after them into the margin of the screen, where the controls of a phone stand.
  const scale = grid.getBoundingClientRect().width / grid.offsetWidth || 1;
  const floor = slide.getBoundingClientRect().bottom - parseFloat(getComputedStyle(slide).paddingBottom) * scale;
  if (after(grid, slide).some((el) => el.getBoundingClientRect().bottom > floor + 3)) return false;
  return cells.every(
    (cell) =>
      tappable(cell) &&
      [cell.firstElementChild, bare ? null : cell.lastElementChild].every((el) => {
        if (!(el instanceof Element) || !drawn(el)) return true;
        // A name clamped to some lines, or to its column, has all of itself.
        if (
          el === cell.lastElementChild &&
          getComputedStyle(el).overflowY !== 'visible' &&
          (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
        )
          return false;
        const r = el.getBoundingClientRect();
        // A cell that clips what does not fit in it is one more box.
        if (getComputedStyle(cell).overflowY !== 'visible' && !within(r, cell.getBoundingClientRect(), 1.5))
          return false;
        // A tilted mark reaches a little beyond its box.
        return boxes.every((q) => within(r, q, 3));
      }),
  );
}

const upTo = (from: number, to: number): number[] =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

/**
 * A grid of badges that does not fit its box is laid out again, only as far as needed: in more columns and then with smaller marks
 * (`--k` for what a design draws around them), and at last with the marks alone, each name in its detail.
 */
export function fitGrid(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>(BADGE_GRIDS).forEach((grid) => {
    const cells = [...grid.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !!c.dataset.d);
    const marks = cells.map((c) => c.firstElementChild as HTMLElement | SVGElement);
    /* The layout of the design, without what was done here before. */
    const reset = (): void => {
      delete grid.dataset.bare;
      delete grid.dataset.scrolls;
      for (const p of ['--k', '--cols', 'grid-template-columns', 'grid-auto-rows', 'row-gap', 'padding-bottom'])
        grid.style.removeProperty(p);
      for (const el of cells) for (const p of ['height', 'max-height', 'min-height']) el.style.removeProperty(p);
      for (const el of marks) for (const p of ['width', 'height', 'min-height', 'flex']) el.style.removeProperty(p);
    };
    reset();
    if (!cells.length || !grid.clientWidth || !grid.clientHeight || fits(grid, cells, false)) return;
    // On a phone on its side the whole stage is scaled down.
    const scale = grid.getBoundingClientRect().width / grid.offsetWidth || 1;
    // Where the design draws the names alone they are all there is: they are never taken away.
    const marked = marks.every(drawn);
    const size = marks.map((m) => {
      const s = getComputedStyle(m);
      return [parseFloat(s.width), parseFloat(s.height)] as const;
    });
    const smallest = Math.min(...size.map(([w, h]) => Math.max(w, h))) * scale;
    // A word wider than its column asks for fewer of them, anything else for more.
    const narrow =
      marked &&
      cells.some((c) => {
        const name = c.lastElementChild!;
        return name.scrollWidth > name.clientWidth + 1 && getComputedStyle(name).overflowX !== 'visible';
      });
    const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;
    const colGap = parseFloat(getComputedStyle(grid).columnGap) || 0;
    const first = cells[0]!.offsetTop;
    const now = Math.max(1, cells.filter((c) => Math.abs(c.offsetTop - first) < cells[0]!.offsetHeight / 2).length);
    for (const bare of marked ? [false, true] : [false]) {
      if (bare) grid.dataset.bare = '';
      const most = Math.max(
        now,
        Math.floor((grid.clientWidth + colGap) / ((bare ? BARE_COL : NAMED_COL) / scale + colGap)),
      );
      for (const k of [1, 0.85, 0.72, 0.6, 0.5, 0.4]) {
        if (k < 1 && smallest * k < MARK_MIN) break;
        for (const cols of narrow && !bare ? upTo(2, now - 1).reverse() : upTo(now, most)) {
          grid.style.setProperty('--k', String(k));
          grid.style.setProperty('--cols', String(cols));
          grid.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`;
          grid.style.gridAutoRows = 'max-content';
          if (gap) grid.style.rowGap = `${gap * k}px`;
          for (const c of cells) {
            c.style.height = 'auto';
            c.style.maxHeight = 'none';
            c.style.minHeight = `${Math.ceil((MARK_MIN + 1) / scale)}px`;
          }
          // What a mark hangs under its cell (a lock, a shadow) stays inside the box.
          grid.style.paddingBottom = '8px';
          marks.forEach((m, i) => {
            const [w, h] = size[i]!;
            m.style.flex = 'none';
            m.style.minHeight = '0';
            m.style.width = `${w * k}px`;
            m.style.height = `${h * k}px`;
          });
          if (fits(grid, cells, bare)) return;
        }
      }
    }
    // Nothing fits: the design's own layout, which scrolls, is better than a half-done one.
    reset();
  });
  // Said for the style sheets: only a box that really scrolls leaves a finger to the browser; on any other it swipes.
  root.querySelectorAll<HTMLElement>(BADGE_GRIDS).forEach((grid) => {
    if (grid.scrollHeight > grid.clientHeight + 1 && getComputedStyle(grid).overflowY !== 'visible')
      grid.dataset.scrolls = '';
  });
}

/**
 * Writes larger whatever text of the stage would be seen under `min` px: a stage scaled down whole shrinks every px minimum
 * of the style sheets with it. Drawn text (SVG) is measured through the scale of its own drawing.
 */
export function raiseText(stage: HTMLElement, scale: number, min: number): void {
  const small: [HTMLElement | SVGElement, number][] = [];
  // Every size is read before any is written: a size in `em` would otherwise grow twice.
  stage.querySelectorAll<HTMLElement | SVGElement>('.slide *').forEach((el) => {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) || el.closest('.bgfx,.sr,title'))
      return;
    const m = el instanceof SVGGraphicsElement ? el.getScreenCTM() : null;
    const by = m ? Math.hypot(m.a, m.b) : scale;
    if (by > 0 && parseFloat(getComputedStyle(el).fontSize) * by < min) small.push([el, min / by]);
  });
  for (const [el, px] of small) {
    el.dataset.fs1 = el.style.fontSize;
    el.style.fontSize = `${px.toFixed(2)}px`;
  }
}

/**
 * Whether the bubble of the hint would lie over a control or a text of the screen, counting only what is seen of each:
 * what the ancestors that hide their overflow leave. The bubble takes a fixed place at the foot, and a long screen reaches it.
 */
export function bubbleCovers(slide: HTMLElement, bubble: DOMRect): boolean {
  const over = (el: Element, r: DOMRect): boolean => {
    let { left, top, right, bottom } = r;
    for (let p: Element | null = el; p && p !== slide; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const q = p.getBoundingClientRect();
      left = Math.max(left, q.left);
      top = Math.max(top, q.top);
      right = Math.min(right, q.right);
      bottom = Math.min(bottom, q.bottom);
    }
    return (
      Math.min(right, bubble.right) - Math.max(left, bubble.left) > 1 &&
      Math.min(bottom, bubble.bottom) - Math.max(top, bubble.top) > 1
    );
  };
  const range = document.createRange();
  return [...slide.querySelectorAll('*')].some((el) => {
    if (el.closest('.bgfx,.conf,.sr') || getComputedStyle(el).visibility === 'hidden') return false;
    if (el.matches('button,a,input,[data-d],[data-drag],[data-replay]') && over(el, el.getBoundingClientRect()))
      return true;
    return [...el.childNodes].some((n) => {
      if (n.nodeType !== 3 || !n.textContent?.trim()) return false;
      range.selectNodeContents(n);
      return [...range.getClientRects()].some((r) => over(el, r));
    });
  });
}

/** Restores the original size of each fitted or raised text (to measure it again in another box). */
export function resetFit(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('[data-fs1]').forEach((el) => {
    el.style.fontSize = el.dataset.fs1!;
    delete el.dataset.fs1;
  });
  root.querySelectorAll<HTMLElement>(FIT).forEach((el) => {
    if (el.dataset.fs0 !== undefined) {
      el.style.fontSize = el.dataset.fs0;
      delete el.dataset.fs0;
    }
  });
}
