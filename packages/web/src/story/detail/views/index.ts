import { moduleView } from '../../../app/modules';
import type { Ctx } from '../../shared/ctx';
import { parseKey, type DetailView } from '../model';
import { commitsView, streakView, wordView } from './activity';
import { badgeView } from './badge';
import { dayView, hourView, monthView } from './calendar';
import { commitView, langView, linesView, otherLangsView, repoView } from './code';
import { personView, reviewsView } from './collaboration';
import { pipesView } from './delivery';
import { growthView } from './growth';
import { traitView } from './traits';

/*
 * Builders of detail views. Everything comes from the data bundle of the person (`Ctx`): if a datum does not exist,
 * neither does the view (it returns null) and the screen does not offer that interaction. No DOM: testable in Node.
 */

// The progress towards a condition lives in the core (the profile evaluation uses it too); re-exported for the web.
export { condProgress } from '@git-wrapped/core';
export * from './activity';
export * from './badge';
export * from './calendar';
export * from './code';
export * from './collaboration';
export * from './delivery';
export * from './growth';
export * from './traits';
export { rankOf } from './common';

/** Resolves a key (`day:2025-03-04`, `badge:fire-streak`…) into its view, or null if that datum does not exist. */
export function viewFor(x: Ctx, key: string): DetailView | null {
  const { kind, arg } = parseKey(key);
  switch (kind) {
    case 'day':
      return dayView(x, arg);
    case 'month':
      return monthView(x, arg);
    case 'hour':
      return hourView(x, arg);
    case 'lang':
      return langView(x, arg);
    case 'langs':
      return otherLangsView(x);
    case 'repo':
      return repoView(x, arg);
    case 'commit':
      return commitView(x);
    case 'lines':
      return linesView(x);
    case 'commits':
      return commitsView(x);
    case 'streak':
      return streakView(x);
    case 'word':
      return wordView(x, arg);
    case 'person':
      return personView(x, arg);
    case 'reviews':
      return reviewsView(x);
    case 'pipes':
      return pipesView(x);
    case 'growth':
      return growthView(x, arg);
    case 'trait':
      return traitView(x, arg);
    case 'badge':
      return badgeView(x, arg);
    default:
      return moduleView(x, kind, arg, (k) => viewFor(x, k));
  }
}
