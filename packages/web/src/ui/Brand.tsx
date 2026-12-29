import { useId } from 'preact/hooks';

/** The mark of git-wrapped: a four-point white star on the blue, violet and cyan gradient. It is the same drawing as the favicon. */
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
      <path d="M32 12l5.2 14.8L52 32l-14.8 5.2L32 52l-5.2-14.8L12 32l14.8-5.2z" fill="#fff" />
    </svg>
  );
}
