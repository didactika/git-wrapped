/** What the service says of a saved credential: never anything of its value. */
export interface SavedCredential {
  name: string;
  saved: string;
  keyId: string;
}

export interface Saved {
  version: string;
  settings: string;
  rules: string | null;
}

export interface Revision {
  id: string;
  date: string;
  message: string;
}

/** Why something could not be saved or read, as the page says it. */
export type Refusal =
  | { kind: 'conflict'; latest: Saved }
  | { kind: 'confirm' }
  | { kind: 'signin' }
  | { kind: 'lastAdmin' }
  | { kind: 'invalid' }
  | { kind: 'denied' }
  | { kind: 'failed'; step?: string };
