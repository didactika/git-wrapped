import type { ProviderType } from './providers.types';

/** A provider as the administrator edits it: every field is text until it is checked. */
export interface Draft {
  type: ProviderType;
  label: string;
  host: string;
  clientId: string;
  proxy: string;
  visible: boolean;
  tenant?: string;
}

export type DraftErrors = Partial<
  Record<'label' | 'host' | 'clientId' | 'proxy' | 'tenant', 'required' | 'host' | 'url' | 'long' | 'duplicate'>
>;
