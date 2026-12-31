import { useEffect, useRef, useState } from 'preact/hooks';
import { reducedMotion } from '../../../ui/hooks';
import { lerp } from './scale';

/** Interpolation between two states of a chart, so a filter moves the bars instead of replacing them. */
export const easeOut = (p: number): number => 1 - (1 - p) ** 3;
export const easeInOut = (p: number): number => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);

/** The values between two maps of key to number. A key that is missing on one side counts as zero there; at p = 1 only the keys of `to` remain. */
export function tweenMaps(
  from: ReadonlyMap<string, number>,
  to: ReadonlyMap<string, number>,
  p: number,
): Map<string, number> {
  const out = new Map<string, number>();
  if (p >= 1) {
    for (const [k, v] of to) out.set(k, v);
    return out;
  }
  for (const [k, v] of to) out.set(k, lerp(from.get(k) ?? 0, v, p));
  for (const [k, v] of from) if (!to.has(k)) out.set(k, lerp(v, 0, p));
  return out;
}

/** The same for arrays of equal length. */
export const tweenArrays = (from: readonly number[], to: readonly number[], p: number): number[] =>
  to.map((v, i) => lerp(from[i] ?? 0, v, p));

/** Follows `target` with an animation of `ms`. It starts from whatever is shown at that moment, so changes in a row do not jump. With reduced motion the value is the target. */
export function useTweenedMap(target: ReadonlyMap<string, number>, ms = 420): ReadonlyMap<string, number> {
  const [shown, setShown] = useState<ReadonlyMap<string, number>>(target);
  const cur = useRef<ReadonlyMap<string, number>>(target);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reducedMotion()) {
      cur.current = target;
      setShown(target);
      return;
    }
    const from = cur.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / ms));
      const v = tweenMaps(from, target, easeOut(p));
      cur.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}

/** 0 to 1 over `ms` each time `key` changes (the entrance of a chart). Always 1 with reduced motion. */
export function useEntrance(key: unknown, ms = 700): number {
  const [p, setP] = useState(reducedMotion() ? 1 : 0);
  useEffect(() => {
    if (reducedMotion()) {
      setP(1);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const q = Math.max(0, Math.min(1, (now - t0) / ms));
      setP(easeOut(q));
      if (q < 1) raf = requestAnimationFrame(step);
    };
    setP(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key, ms]);
  return p;
}
