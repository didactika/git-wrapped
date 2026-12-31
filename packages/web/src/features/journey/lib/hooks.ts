import type { RefObject } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

/** The width and height of an element, kept up to date. It is measured before the first paint, so a chart never shows at a wrong size. */
export function useSize<T extends Element>(): [RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const r = el.getBoundingClientRect();
      setSize((s) =>
        Math.abs(s.w - r.width) < 0.5 && Math.abs(s.h - r.height) < 0.5 ? s : { w: r.width, h: r.height },
      );
    };
    read();
    if (!('ResizeObserver' in window)) return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}

/** True while a media query matches. */
export function useMedia(query: string, initial = false): boolean {
  const get = () => {
    try {
      return matchMedia(query).matches;
    } catch {
      return initial;
    }
  };
  const [m, setM] = useState(get);
  useEffect(() => {
    let mq: MediaQueryList;
    try {
      mq = matchMedia(query);
    } catch {
      return;
    }
    const f = () => setM(mq.matches);
    f();
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, [query]);
  return m;
}

/** A function that runs at most once per animation frame, with the last arguments it was given. */
export function useFrame<A extends unknown[]>(fn: (...a: A) => void): (...a: A) => void {
  const last = useRef(fn);
  last.current = fn;
  const raf = useRef(0);
  const args = useRef<A | null>(null);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return useCallback((...a: A) => {
    args.current = a;
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      if (args.current) last.current(...args.current);
    });
  }, []);
}

/** Calls `fn` when Escape is pressed anywhere, while `on` is true. */
export function useEscape(on: boolean, fn: () => void): void {
  const f = useRef(fn);
  f.current = fn;
  useEffect(() => {
    if (!on) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') f.current();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [on]);
}
