import { useEffect, useRef, useState } from 'preact/hooks';
import { useMounted } from '../ui/hooks';

export interface Bar {
  key: string;
  label: string;
  value: number;
  aria: string;
}

/** Accessible bar chart in SVG. Each bar is a button: click, Enter or Space selects it and the page shows its details in a panel (no floating tooltips). */
export function BarChart({
  data,
  selected,
  onSelect,
  label,
  height = 170,
  compare,
}: {
  data: Bar[];
  selected?: string | null;
  onSelect?: (k: string) => void;
  label: string;
  height?: number;
  compare?: Record<string, number>;
}) {
  const on = useMounted();
  // One unit is one pixel, so the labels keep a readable size at any width.
  const box = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(600);
  useEffect(() => {
    const el = box.current;
    if (!el || !('ResizeObserver' in window)) return;
    const ro = new ResizeObserver(() => setW(Math.max(240, Math.round(el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pad = { l: 4, r: 4, t: 8, b: 22 };
  const max = Math.max(1, ...data.map((d) => d.value), ...Object.values(compare ?? {}));
  const bw = (W - pad.l - pad.r) / Math.max(1, data.length);
  const H = height;
  const ch = H - pad.t - pad.b;
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor((W - 8) / 52))));
  return (
    <svg class="chart" ref={box} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={label} style={{ height: `${H}px` }}>
      <line class="chart-axis" x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} />
      {data.map((d, i) => {
        const x = pad.l + i * bw;
        const h = (d.value / max) * ch;
        const c = compare?.[d.key];
        return (
          <g
            key={d.key}
            class={`chart-col${selected === d.key ? ' is-selected' : ''}`}
            role={onSelect ? 'button' : 'img'}
            tabindex={onSelect ? 0 : undefined}
            aria-label={d.aria}
            aria-pressed={onSelect ? selected === d.key : undefined}
            onClick={() => onSelect?.(d.key)}
            onKeyDown={(e) => {
              if (onSelect && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onSelect(d.key);
              }
            }}
          >
            <rect class="chart-hit" x={x} y={pad.t} width={bw} height={ch + pad.b} />
            {c !== undefined && (
              <rect
                class="chart-bar is-ghost"
                x={x + bw * 0.12}
                width={bw * 0.76}
                y={pad.t + ch - (c / max) * ch}
                height={(c / max) * ch}
                rx="2"
              />
            )}
            <rect
              class="chart-bar"
              x={x + bw * (c !== undefined ? 0.22 : 0.16)}
              width={bw * (c !== undefined ? 0.56 : 0.68)}
              y={pad.t + ch - h}
              height={Math.max(1, h)}
              rx="2"
              style={{ transform: on ? 'scaleY(1)' : 'scaleY(0)', transitionDelay: `${Math.min(i * 18, 360)}ms` }}
            />
            {i % every === 0 && (
              <text class="chart-label" x={x + bw / 2} y={H - 6} text-anchor="middle">
                {d.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
