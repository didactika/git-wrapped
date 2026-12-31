/** The few icons of the statistics that the shared set does not have. Same grid and stroke, so they sit with the others. */
const P = {
  table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14',
  zoomIn: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3M11 8v6M8 11h6',
  zoomOut: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3M8 11h6',
  reset: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  brush: 'M4 8V4M4 4h4M20 16v4M20 20h-4M4 16v4h4M20 8V4h-4M9 9h6v6H9z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  mountain: 'M3 19l6-10 4 6 3-4 5 8z',
  pin: 'M12 17v5M8 3h8l-1 6 3 4H6l3-4z',
  close: 'M6 6l12 12M18 6L6 18',
  swap: 'M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  chevL: 'M15 5l-7 7 7 7',
  chevR: 'M9 5l7 7-7 7',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  hand: 'M8 13V6a1.5 1.5 0 0 1 3 0v5m0-1V4.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V14c0 4-2 7-6 7-3 0-4-2-6-5l-1-2a1.5 1.5 0 0 1 2.5-1.5L8 13',
} as const;
export type JIconName = keyof typeof P;

export function JIcon({ name, size = 18 }: { name: JIconName; size?: number }) {
  return (
    <svg
      class="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={P[name]} />
    </svg>
  );
}
