import type { Caller } from '../../services/caller.types';
import type { SettingsStore } from '../../storage/store.types';

export interface AdminContext {
  store: SettingsStore;
  /** `CREDENTIALS_PUBLIC_KEY`. Without it, no credential is saved from the site. */
  publicKey?: string;
  /** The accounts of the service. */
  accounts: Record<string, { admin?: boolean; id?: string }>;
  identify: () => Promise<Caller | { status: number; error: string }>;
  body: () => Promise<Record<string, unknown> | null>;
  reply: (data: unknown, status?: number) => Response;
  now: number;
}
