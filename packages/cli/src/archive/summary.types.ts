export interface SummaryRow {
  id: string;
  name: string;
  login?: string;
  status: 'activa' | 'pasada' | 'puntual';
  first: string | null;
  last: string | null;
  prs: number;
  reviews: number;
  repos: Record<string, { commits: number; additions: number; deletions: number; months: Record<string, number> }>;
}
