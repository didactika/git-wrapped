import type { IndexAccount } from '../../../data/site.types';

export type NewAccount = IndexAccount & { tenant?: string; subject?: string };
