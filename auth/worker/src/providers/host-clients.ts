import { isHostname, list, normHost } from '../utils/strings';

/** Allowed hosts, as `host` or `host=client_id`. */
export function hostClients(value: string | undefined): Map<string, string | undefined> {
  const m = new Map<string, string | undefined>();
  for (const e of list(value)) {
    const [h, id] = e.split('=');
    if (h && isHostname(normHost(h))) m.set(normHost(h), id?.trim() || undefined);
  }
  return m;
}
