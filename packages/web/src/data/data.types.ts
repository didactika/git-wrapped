import type { WrappedBundle } from '@git-wrapped/core';

export interface PersonStats {
  id: string;
  name: string;
  stats: WrappedBundle['stats'];
  slides: WrappedBundle['slides'];
  commits: number;
}
