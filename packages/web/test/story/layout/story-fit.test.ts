import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { fitGrid } from '../../../src/story/layout/fit';

/* The tests run without a browser: a grid of twenty badges 400 px wide, with marks of 40 px and names of 20 px, laid out by hand. */
class Style {
  [name: string]: unknown;
  setProperty(name: string, value: string): void {
    this[name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())] = value;
  }
  removeProperty(name: string): void {
    delete this[name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())];
  }
}
class Box {
  style = new Style();
  dataset: Record<string, string> = {};
  children: Box[] = [];
  parentElement: Box | null = null;
  clientWidth = 400;
  offsetWidth = 400;
  scrollHeight = 0;
  constructor(readonly rect: () => [left: number, top: number, width: number, height: number]) {}
  get offsetTop(): number {
    return this.rect()[1];
  }
  get offsetHeight(): number {
    return this.rect()[3];
  }
  get clientHeight(): number {
    return this.rect()[3];
  }
  get firstElementChild(): Box | undefined {
    return this.children[0];
  }
  get lastElementChild(): Box | undefined {
    return this.children[this.children.length - 1];
  }
  closest(): Box | null {
    return this.parentElement;
  }
  getBoundingClientRect() {
    const [left, top, width, height] = this.rect();
    return { left, top, width, height, right: left + width, bottom: top + height };
  }
}

function badges(room: number, drawn = true, word = 0) {
  const size = { height: room };
  const slide = new Box(() => [0, 0, 400, size.height]);
  const grid = new Box(() => [0, 0, 400, size.height]);
  grid.parentElement = slide;
  const columns = () => Number(/repeat\((\d+)/.exec(String(grid.style.gridTemplateColumns))?.[1] ?? 4);
  const markSize = (m: Box) => (drawn ? parseFloat(String(m.style.width ?? 40)) : 0);
  grid.children = Array.from({ length: 20 }, (_, i) => {
    const height = () => markSize(mark) + ('bare' in grid.dataset ? 0 : 20);
    const at = (): [number, number, number] => [
      (i % columns()) * (400 / columns()),
      Math.floor(i / columns()) * height(),
      400 / columns(),
    ];
    const cell = new Box(() => [...at(), height()]);
    cell.dataset.d = `badge:${i}`;
    const mark: Box = new Box(() => (drawn ? [at()[0], at()[1], markSize(mark), markSize(mark)] : [0, 0, 0, 0]));
    const name = new Box(() => [at()[0], at()[1] + markSize(mark), at()[2], 20]);
    Object.assign(name, { overflow: 'hidden' });
    if (word)
      Object.defineProperties(name, {
        scrollWidth: { get: () => Math.max(word, 400 / columns()) },
        clientWidth: { get: () => 400 / columns() },
        scrollHeight: { value: 20 },
      });
    cell.children = [mark, name];
    return cell;
  });
  const root = { querySelectorAll: () => [grid] } as unknown as ParentNode;
  const tried: string[] = [];
  const set = grid.style.setProperty.bind(grid.style);
  let k = '1';
  grid.style.setProperty = (name: string, value: string) => {
    if (name === '--k') k = value;
    if (name === '--cols') tried.push(`${k}${'bare' in grid.dataset ? ' bare' : ''} x${value}`);
    set(name, value);
  };
  return { grid, size, root, tried, fit: () => fitGrid(root) };
}

beforeAll(() => {
  vi.stubGlobal('Element', Box);
  vi.stubGlobal('HTMLElement', Box);
  vi.stubGlobal('getComputedStyle', (el: { overflow?: string }) => ({
    overflowX: el.overflow ?? 'visible',
    overflowY: el.overflow ?? 'visible',
    width: '40px',
    height: '40px',
    rowGap: '0px',
    columnGap: '0px',
  }));
});
afterAll(() => {
  vi.unstubAllGlobals();
});

describe('a grid of badges', () => {
  it('is left as its design lays it out when it fits', () => {
    const { grid, tried, fit } = badges(300);
    fit();
    expect(tried).toEqual([]);
    expect(grid.style.gridTemplateColumns).toBeUndefined();
  });
  it('takes more columns first', () => {
    const { grid, tried, fit } = badges(250);
    fit();
    expect(tried).toEqual(['1 x4', '1 x5']);
    expect(grid.children[0]!.firstElementChild!.style.width).toBe('40px');
  });
  it('then makes the marks smaller', () => {
    const { grid, tried, fit } = badges(200);
    fit();
    expect(tried).toEqual(['1 x4', '1 x5', '1 x6', '0.85 x4', '0.85 x5', '0.85 x6', '0.72 x4', '0.72 x5']);
    expect('bare' in grid.dataset).toBe(false);
  });
  it('and at last leaves the marks alone', () => {
    const { grid, tried, fit } = badges(100);
    fit();
    expect('bare' in grid.dataset).toBe(true);
    expect(tried.at(-1)).toBe('1 bare x10');
    // No mark is made smaller than 24 px: 40 px go down to 0.6 and no further.
    expect(tried.some((t) => t.startsWith('0.5') || t.startsWith('0.4'))).toBe(false);
  });
  it('takes fewer columns where a word is wider than its column', () => {
    const { grid, tried, fit } = badges(500, true, 120);
    fit();
    expect(tried).toEqual(['1 x3']);
    expect('bare' in grid.dataset).toBe(false);
  });
  it('keeps the names where the design draws no marks', () => {
    const { grid, tried, fit } = badges(100, false);
    fit();
    expect('bare' in grid.dataset).toBe(false);
    expect(tried.some((t) => t.includes('bare'))).toBe(false);
  });
  it('keeps the layout of its design when nothing fits', () => {
    const { grid, fit } = badges(30);
    fit();
    expect('bare' in grid.dataset).toBe(false);
    expect(grid.style.gridTemplateColumns).toBeUndefined();
    expect(grid.children[0]!.firstElementChild!.style.width).toBeUndefined();
  });
  it('says which box scrolls, and only that one', () => {
    const { grid, size, fit } = badges(30);
    Object.assign(grid, { overflow: 'auto', scrollHeight: 200 });
    fit();
    expect('scrolls' in grid.dataset).toBe(true);
    size.height = 300;
    fit();
    expect('scrolls' in grid.dataset).toBe(false);
  });
  it('goes back to the layout of its design when there is room again', () => {
    const { grid, size, fit } = badges(100);
    fit();
    size.height = 400;
    fit();
    expect('bare' in grid.dataset).toBe(false);
    expect(
      [
        grid.style.gridTemplateColumns,
        grid.style.K,
        grid.style.Cols,
        grid.style.paddingBottom,
        grid.children[0]!.style.minHeight,
        grid.children[0]!.firstElementChild!.style.width,
      ].filter((v) => v !== undefined),
    ).toEqual([]);
  });
});
