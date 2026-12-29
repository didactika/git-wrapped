import { useId } from 'preact/hooks';

/** The mark of git-wrapped: a git graph (a branch that leaves the main line) ending in the four-point star of the Wrapped, on the blue, violet and cyan gradient. It is the same drawing as the favicon. */
export function BrandMark({ size = 32 }: { size?: number }) {
  const g = useId();
  return (
    <svg class="brand-svg" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--brand-1)' }} />
          <stop offset=".55" style={{ stopColor: 'var(--brand-2)' }} />
          <stop offset="1" style={{ stopColor: 'var(--brand-3)' }} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${g})`} />
      <g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round">
        <path d="M21 15v34" />
        <path d="M21 42c0-11 22-8 22-21" />
      </g>
      <circle cx="21" cy="15" r="6.5" fill="#fff" />
      <circle cx="21" cy="49" r="6.5" fill="#fff" />
      <circle cx="21" cy="15" r="2.6" style={{ fill: 'var(--brand-2)' }} />
      <circle cx="21" cy="49" r="2.6" style={{ fill: 'var(--brand-2)' }} />
      <path d="M44 7l3.6 9.4L57 20l-9.4 3.6L44 33l-3.6-9.4L31 20l9.4-3.6z" fill="#fff" />
    </svg>
  );
}
