/** SVG paths of the charts: straight or smooth (monotone) lines, areas, bands and the stack of a streamgraph. Pure functions. */
export type Pt = readonly [number, number];
export type Curve = 'linear' | 'monotone';

const f = (n: number): string => (Math.round(n * 100) / 100).toString();

/** Tangents of a monotone cubic through the points (Fritsch and Carlson): the curve never overshoots the data. */
function tangents(p: readonly Pt[]): number[] {
  const n = p.length; const d: number[] = []; const m = new Array<number>(n).fill(0);
  for (let i = 0; i < n - 1; i++) { const h = (p[i + 1] as Pt)[0] - (p[i] as Pt)[0]; d.push(h === 0 ? 0 : ((p[i + 1] as Pt)[1] - (p[i] as Pt)[1]) / h); }
  if (n < 2) return m;
  m[0] = d[0] as number; m[n - 1] = d[n - 2] as number;
  for (let i = 1; i < n - 1; i++) m[i] = (d[i - 1] as number) * (d[i] as number) <= 0 ? 0 : ((d[i - 1] as number) + (d[i] as number)) / 2;
  for (let i = 0; i < n - 1; i++) {
    const di = d[i] as number;
    if (di === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = (m[i] as number) / di; const b = (m[i + 1] as number) / di; const s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * di; m[i + 1] = k * b * di; }
  }
  return m;
}

/** The segments of a line from the point where it starts (without the first M). */
function segs(p: readonly Pt[], curve: Curve): string {
  if (curve === 'linear' || p.length < 3) return p.slice(1).map((q) => `L${f(q[0])},${f(q[1])}`).join('');
  const m = tangents(p); let s = '';
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i] as Pt; const b = p[i + 1] as Pt; const h = (b[0] - a[0]) / 3;
    s += `C${f(a[0] + h)},${f(a[1] + (m[i] as number) * h)} ${f(b[0] - h)},${f(b[1] - (m[i + 1] as number) * h)} ${f(b[0])},${f(b[1])}`;
  }
  return s;
}

/** The runs of consecutive defined points; a null splits the line. */
const runs = (pts: readonly (Pt | null)[]): Pt[][] => {
  const out: Pt[][] = []; let cur: Pt[] = [];
  for (const q of pts) { if (q) cur.push(q); else if (cur.length) { out.push(cur); cur = []; } }
  if (cur.length) out.push(cur);
  return out;
};

/** A line through the points; where a point is null the line breaks. */
export function linePath(pts: readonly (Pt | null)[], curve: Curve = 'linear'): string {
  return runs(pts).map((r) => `M${f((r[0] as Pt)[0])},${f((r[0] as Pt)[1])}${segs(r, curve)}`).join('');
}

/** The area between a line and a horizontal baseline, one shape for every run of defined points. */
export function areaPath(pts: readonly (Pt | null)[], baseline: number, curve: Curve = 'linear'): string {
  return runs(pts).map((r) => {
    const a = r[0] as Pt; const z = r[r.length - 1] as Pt;
    return `M${f(a[0])},${f(baseline)}L${f(a[0])},${f(a[1])}${segs(r, curve)}L${f(z[0])},${f(baseline)}Z`;
  }).join('');
}

/** The band between an upper and a lower line (both left to right, same x). */
export function bandPath(top: readonly Pt[], bottom: readonly Pt[], curve: Curve = 'monotone'): string {
  if (!top.length) return '';
  const rev = [...bottom].reverse();
  return `M${f((top[0] as Pt)[0])},${f((top[0] as Pt)[1])}${segs(top, curve)}L${f((rev[0] as Pt)[0])},${f((rev[0] as Pt)[1])}${segs(rev, curve)}Z`;
}

export type StackOffset = 'zero' | 'expand' | 'silhouette';
/** The stack of several series over the same points: for each series and point, the lower and upper edge. 'expand' scales every point to 1; 'silhouette' centres the stack on 0 (a streamgraph). */
export function stack(series: readonly (readonly number[])[], offset: StackOffset = 'zero'): [number, number][][] {
  const n = series[0]?.length ?? 0;
  const out: [number, number][][] = series.map(() => []);
  for (let i = 0; i < n; i++) {
    const total = series.reduce((t, s) => t + Math.max(0, s[i] ?? 0), 0);
    let base = offset === 'silhouette' ? -total / 2 : 0;
    const k = offset === 'expand' ? (total > 0 ? 1 / total : 0) : 1;
    if (offset === 'silhouette') base *= k;
    series.forEach((s, j) => { const v = Math.max(0, s[i] ?? 0) * k; (out[j] as [number, number][]).push([base, base + v]); base += v; });
  }
  return out;
}
