import type { SealedCredential } from '../../../../packages/core/src/sealed';

export interface SettingsFiles {
  settings: string;
  rules: string | null;
}
export interface Snapshot extends SettingsFiles {
  version: string;
}
export interface Revision {
  id: string;
  date: string;
  message: string;
}

export interface CredentialShelf {
  /** The sealed credentials, by name; none where none was saved. */
  credentials(): Promise<SealedCredential[]>;
  /** Saves one over whatever was under its name. Each name is written on its own: two saves never lose one another. */
  putCredential(sealed: SealedCredential, message: string): Promise<void>;
  removeCredential(name: string, message: string): Promise<void>;
}

export interface SettingsStore extends CredentialShelf {
  /** The current settings, or those of a revision of the history. null: nothing has been saved there yet. */
  read(id?: string): Promise<Snapshot | null>;
  /** 'conflict' if the settings are no longer those of `expected`: nothing is written. */
  write(expected: string, next: SettingsFiles, message: string): Promise<Snapshot | 'conflict'>;
  /** The newest first. */
  history(): Promise<Revision[]>;
}

/**
 * Where a store failed: reaching it, the private key of the App, the installation of the App, its token, the repository, reading
 * or writing. It is all that whoever asks is told of a failure.
 */
export type StoreStep = 'connect' | 'key' | 'app' | 'token' | 'repository' | 'read' | 'write';

export interface GithubStoreOptions {
  repository: string;
  appId: string;
  privateKey: string;
  fetch: typeof fetch;
  now?: () => number;
}

export interface Row extends SettingsFiles {
  revision: number;
  date: string;
  message: string;
}

export interface RevisionLog extends CredentialShelf {
  /** The revision with the highest number. */
  latest(): Promise<Row | null>;
  at(revision: number): Promise<Row | null>;
  /** false if a revision with that number exists: nothing is written. */
  append(row: Row): Promise<boolean>;
  /** The newest first. */
  list(limit: number): Promise<Pick<Row, 'revision' | 'date' | 'message'>[]>;
}
