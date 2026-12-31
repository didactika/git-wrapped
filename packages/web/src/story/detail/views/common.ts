import type { Stats } from '@git-wrapped/core';
import type { Ctx } from '../../shared/ctx';
import { list } from '../model';

export const round1 = (v: number) => Math.round(v * 10) / 10;
export const pctOf = (part: number, total: number) => (total > 0 ? round1((part / total) * 100) : 0);
export const daysOf = (s: Stats): [string, number][] => Object.entries(s['calendar.days']).filter(([, v]) => v > 0);
export const commitsWord = (x: Ctx, n: number) => x.t('u.commits', { n });
export const sameMonthDays = (s: Stats, ym: string): [string, number][] => daysOf(s).filter(([d]) => d.startsWith(ym));

/** Position (1 = the highest) of `value` in a list of values. */
export const rankOf = (value: number, all: number[]): number => 1 + all.filter((v) => v > value).length;

export const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;
