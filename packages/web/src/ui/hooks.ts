import { useEffect, useRef, useState } from 'preact/hooks';

export const reducedMotion = (): boolean => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; } };

/** Counts from 0 to `value` once the element is on screen. With reduced motion the final value shows at once. */
export function useCountUp(value: number, ms = 1100): [number, { current: HTMLElement | null }] {
  const ref = useRef<HTMLElement | null>(null);
  const [v, setV] = useState(reducedMotion() ? value : 0);
  useEffect(() => {
    if (reducedMotion()) { setV(value); return; }
    const el = ref.current; let raf = 0; let io: IntersectionObserver | null = null;
    const run = () => { const t0 = performance.now(); const step = (now: number) => { const p = Math.min(1, (now - t0) / ms); setV(Math.round(value * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
    if (el && 'IntersectionObserver' in window) { io = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) { io?.disconnect(); run(); } }, { threshold: 0.2 }); io.observe(el); } else run();
    return () => { cancelAnimationFrame(raf); io?.disconnect(); };
  }, [value, ms]);
  return [v, ref];
}

/** True one frame after mount: lets charts grow from zero with a CSS transition. */
export function useMounted(): boolean {
  const [m, setM] = useState(reducedMotion());
  useEffect(() => { const id = requestAnimationFrame(() => setM(true)); return () => cancelAnimationFrame(id); }, []);
  return m;
}
