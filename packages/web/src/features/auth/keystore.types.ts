export interface Vault {
  put(file: string, key: CryptoKey, expiresAt: number): Promise<void>;
  get(file: string, now?: number): Promise<CryptoKey | null>;
  /** Removes the keys whose session has ended. */
  prune(now?: number): Promise<void>;
  clear(): Promise<void>;
}
