import type { DesignSetting, YearsRule } from '@git-wrapped/core';

export interface YearsKey {
  open: YearsRule['open'];
  automatic_from?: number;
  closed?: number[];
  designs?: Record<string, DesignSetting>;
  design_seed?: string;
}

export type Mode = 'all' | 'last' | 'from' | 'chosen';
