import type { CredentialField } from './credentials';

/** `present`: there is a value. `app`: the GitHub App is used. `expiring`: the provider says it expires soon. */
export type CredentialState = 'present' | 'app' | 'expiring' | 'missing' | 'rejected';
export interface CredentialStatus {
  field: CredentialField;
  name: string;
  state: CredentialState;
  /** YYYY-MM-DD, if the provider says it. */ expires?: string;
  /** The value was the one saved from the administration, not one of the environment. */ stored?: boolean;
}
/** `source` is the position in `sources`; `label` (the organisation or the server) is missing in an encrypted instance. */
export interface SourceStatus {
  source: number;
  type: string;
  label?: string;
  credentials: CredentialStatus[];
}
/** What is published in `data/credentials.json`. */
export interface CredentialReport {
  at: string;
  sources: SourceStatus[];
}
