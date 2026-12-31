import type { ConfigIssue } from '../shared/messages';

export type Settings = Record<string, unknown>;

export interface SettingsFiles {
  settings: string;
  rules: string | null;
}
export type Applied =
  | { ok: true; files: SettingsFiles }
  | { ok: false; error: 'invalid_request' | 'not_editable' | 'invalid_settings'; issues?: ConfigIssue[] };
