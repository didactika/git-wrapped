import type { CredentialState, CredentialStatus } from '@git-wrapped/core';

/** One thing to do: a sentence of the locale, what to copy and where to go. */
export interface Step {
  text: string;
  params?: Record<string, string>;
  copy?: string;
  link?: { href: string; text: string };
  /** One of the two ways of giving a value, of which one is followed. */ option?: 'env' | 'file';
  /** Something to know, not a step. */ note?: boolean;
}

export interface CredentialRow {
  key: string;
  type: string;
  label: string;
  credentials: {
    field: CredentialStatus['field'];
    name: string;
    state: CredentialState | 'unknown';
    expires?: string;
    stored?: boolean;
  }[];
}
