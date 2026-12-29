import type { Access, Session } from './session';

/** Asks the key service for the personal file and key of an encrypted instance. null: the account is not a member. */
export async function fetchAccess(keyProxy: string, s: Pick<Session, 'provider' | 'host' | 'token' | 'proof'>, f: typeof fetch = fetch): Promise<Access | null> {
  const res = await f(`${keyProxy.replace(/\/+$/, '')}/key`, {
    method: 'POST', headers: { Authorization: `Bearer ${s.token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ provider: s.provider, ...(s.host ? { host: s.host } : {}), ...(s.proof ? { proof: s.proof } : {}) }),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`key-service-${res.status}`);
  const j = (await res.json()) as Partial<Access>;
  if (typeof j.file !== 'string' || typeof j.key !== 'string' || !/^[\w-]+$/.test(j.file)) throw new Error('key-service-invalid');
  return { file: j.file, key: j.key, admin: !!j.admin };
}
