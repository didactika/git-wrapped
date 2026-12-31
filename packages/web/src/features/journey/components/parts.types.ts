/* ---------- readout ---------- */
export interface ReadRow {
  name: string;
  value: string;
  color?: string;
  dash?: boolean;
  sub?: string;
  tone?: 'up' | 'down';
  strong?: boolean;
}
