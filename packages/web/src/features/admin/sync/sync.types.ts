/** Running by hand the workflow that publishes the site (workflow_dispatch). Pure functions: the token travels only in the request headers. */
export type SyncFailure = 'unauthorized' | 'forbidden' | 'notfound' | 'invalid' | 'network' | 'other';

export type SyncResult = { ok: true; ref: string } | { ok: false; reason: SyncFailure; status?: number };
