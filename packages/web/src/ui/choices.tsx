import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

export interface Choice<T extends string> {
  value: T;
  label: string;
  content: ComponentChildren;
}
/**
 * One choice among drawn samples: a group of radio buttons laid out as a grid. Arrows move and choose (up and down by the row
 * as it is drawn), Home and End go to the ends, and the chosen one is kept in sight.
 */
export function PickGrid<T extends string>({
  label,
  value,
  options,
  onChange,
  class: cls,
}: {
  label: string;
  value: T;
  options: Choice<T>[];
  onChange: (v: T) => void;
  class?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const at = options.findIndex((o) => o.value === value);
  useEffect(() => {
    // Only the grid scrolls: the dialog around it stays where it is.
    const el = box.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    const grid = box.current;
    if (!el || !grid || grid.scrollHeight <= grid.clientHeight) return;
    const e = el.getBoundingClientRect();
    const g = grid.getBoundingClientRect();
    if (e.top < g.top) grid.scrollTop -= g.top - e.top + 8;
    else if (e.bottom > g.bottom) grid.scrollTop += e.bottom - g.bottom + 8;
  }, [value, options.length]);
  const key = (ev: KeyboardEvent, i: number) => {
    const all = [...(box.current?.querySelectorAll<HTMLElement>('[role=radio]') ?? [])];
    const top = all[0]?.offsetTop;
    const cols = Math.max(1, all.filter((b) => b.offsetTop === top).length);
    const to =
      ev.key === 'ArrowRight'
        ? i + 1
        : ev.key === 'ArrowLeft'
          ? i - 1
          : ev.key === 'ArrowDown'
            ? i + cols
            : ev.key === 'ArrowUp'
              ? i - cols
              : ev.key === 'Home'
                ? 0
                : ev.key === 'End'
                  ? all.length - 1
                  : null;
    if (to === null) return;
    ev.preventDefault();
    const j = Math.max(0, Math.min(all.length - 1, to));
    all[j]?.focus();
    const o = options[j];
    if (o) onChange(o.value);
  };
  return (
    <div class={`pick-grid ${cls ?? ''}`} role="radiogroup" aria-label={label} ref={box}>
      {options.map((o, i) => (
        <button
          type="button"
          key={o.value}
          role="radio"
          class="pick"
          aria-checked={o.value === value}
          aria-label={o.label}
          title={o.label}
          tabIndex={(at < 0 ? i === 0 : i === at) ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => key(e, i)}
        >
          {o.content}
        </button>
      ))}
    </div>
  );
}
