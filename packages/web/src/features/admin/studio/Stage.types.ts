import type { WrappedBundle } from '@git-wrapped/core';
import type { Person } from './rule-help.types';

export interface Shown {
  screen: 'badges' | 'archetype';
  profile: WrappedBundle['profile'];
  person: Person | null;
  /** The badge the dialog is about. */ focus?: string;
}
