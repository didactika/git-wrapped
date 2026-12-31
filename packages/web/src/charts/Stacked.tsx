import { useEffect, useRef, useState } from 'preact/hooks';
import { useMounted } from '../ui/hooks';

export interface StackRow {
  key: string;
  label: string;
  values: Record<string, number>;
  aria: string;
}

/** Columns that add up to 100: each is a button that opens the details of its year in the panel. */
export function StackedBars({
  rows,
  names,
  selected,
  onSelect,
  label,
  height = 200,
}: {
  rows: StackRow[];
  names: string[];
  selected?: string | null;
  onSelect?: (k: string) => void;
  label: string;
  height?: number;
}) {
  const on = useMounted();
  const box = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(600);
  useEffect(() => {
    const el = box.current;
    if (!el || !('ResizeObserver' in window)) return;
    const ro = new ResizeObserver(() => setW(Math.max(240, Math.round(el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pad = { t: 6, b: 22 };
  const H = height;
  const ch = H - pad.t - pad.b;
  const bw = W / Math.max(1, rows.length);
  return (
    <div class="stacked">
      <svg
        class="chart"
        ref={box}
        viewBox={`0 0 ${W} ${H}`}
        role="group"
        aria-label={label}
        style={{ height: `${H}px` }}
      >
        <line class="chart-axis" x1={0} x2={W} y1={H - pad.b} y2={H - pad.b} />
        {rows.map((r, i) => {
          let acc = 0;
          const x = i * bw;
          return (
            <g
              key={r.key}
              class={`chart-col${selected === r.key ? ' is-selected' : ''}`}
              role={onSelect ? 'button' : 'img'}
              tabindex={onSelect ? 0 : undefined}
              aria-label={r.aria}
              aria-pressed={onSelect ? selected === r.key : undefined}
              onClick={() => onSelect?.(r.key)}
              onKeyDown={(e) => {
                if (onSelect && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelect(r.key);
                }
              }}
            >
              <rect class="chart-hit" x={x} y={pad.t} width={bw} height={ch + pad.b} />
              {names.map((n, k) => {
                const v = r.values[n] ?? 0;
                const h = (v / 100) * ch;
                const y = pad.t + ch - ((acc + v) / 100) * ch;
                acc += v;
                return (
                  <rect
                    key={n}
                    class={`stack-seg series-${k % 7}`}
                    x={x + bw * 0.14}
                    width={bw * 0.72}
                    y={y}
                    height={Math.max(0, h)}
                    style={{ transform: on ? 'scaleY(1)' : 'scaleY(0)', transitionDelay: `${i * 60 + k * 30}ms` }}
                  />
                );
              })}
              <text class="chart-label" x={x + bw / 2} y={H - 6} text-anchor="middle">
                {r.label}
              </text>
            </g>
          );
        })}
      </svg>
      <ul class="legend">
        {names.map((n, k) => (
          <li key={n}>
            <i class={`swatch series-${k % 7}`} aria-hidden="true" />
            {n}
          </li>
        ))}
      </ul>
    </div>
  );
}
