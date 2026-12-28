import type { WrappedBundle } from '@git-wrapped/core';

export interface PublicConfig {
  v: 1; title: string; edition: 'community' | 'team'; languages: string[]; timezone: string; period: string; publishOn: string | null;
  encrypted: boolean; demo: boolean; generatedAt: string; people: number; demoId: string | null;
}
export interface IndexRow { id: string; name: string; login?: string; commits: number; years: number[]; demo?: boolean }
export interface PersonFile { v: 1; id: string; name: string; login?: string; current: string; bundles: Record<string, WrappedBundle> }
export interface SummaryRow {
  id: string; name: string; login?: string; status: 'activa' | 'pasada' | 'puntual'; first: string | null; last: string | null; prs: number; reviews: number;
  repos: Record<string, { commits: number; additions: number; deletions: number; months: Record<string, number> }>;
}
