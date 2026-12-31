import type { AuthProvider } from '../../data/site.types';

export type ProviderType = AuthProvider['type'];

/** A sign-in the visitor can use, already validated and ordered. */
export interface Provider {
  id: string;
  type: ProviderType;
  label?: string;
  host?: string;
  tenant?: string;
  clientId: string;
  proxy?: string;
  order: number;
}
