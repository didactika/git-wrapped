import { useEffect, useRef, useState } from 'preact/hooks';

export const reducedMotion = (): boolean => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return true;
  }
};

/** Counts from 0 to `value` once the element is on screen. With reduced motion the final value shows at once. */
export function useCountUp(value: number, ms = 1100): [number, { current: HTMLElement | null }] {
  const ref = useRef<HTMLElement | null>(null);
  const [v, setV] = useState(reducedMotion() ? value : 0);
  useEffect(() => {
    if (reducedMotion()) {
      setV(value);
      return;
    }
    const el = ref.current;
    let raf = 0;
    let io: IntersectionObserver | null = null;
    const run = () => {
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / ms);
        setV(Math.round(value * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    if (el && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(
        (e) => {
          if (e[0]?.isIntersecting) {
            io?.disconnect();
            run();
          }
        },
        { threshold: 0.2 },
      );
      io.observe(el);
    } else run();
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
    };
  }, [value, ms]);
  return [v, ref];
}

/** True one frame after mount: lets charts grow from zero with a CSS transition. */
export function useMounted(): boolean {
  const [m, setM] = useState(reducedMotion());
  useEffect(() => {
    const id = requestAnimationFrame(() => setM(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return m;
}

/** A number that runs from 0 to `value` each time `active` turns on (a card that comes to the front). With reduced motion it is simply the value. */
export function useCountWhen(value: number, active: boolean, ms = 1100): number {
  const [v, setV] = useState(value);
  useEffect(() => {
    if (reducedMotion()) {
      setV(value);
      return;
    }
    if (!active) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      setV(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    setV(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, active, ms]);
  return v;
}

/** Calls `fn` every `ms` while the page is visible and motion is allowed. */
export function useTicker(fn: () => void, ms: number): void {
  const f = useRef(fn);
  f.current = fn;
  useEffect(() => {
    if (reducedMotion()) return;
    const id = window.setInterval(() => {
      if (!document.hidden) f.current();
    }, ms);
    return () => window.clearInterval(id);
  }, [ms]);
}
