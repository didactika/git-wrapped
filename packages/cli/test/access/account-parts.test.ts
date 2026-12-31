import { describe, expect, it } from 'vitest';
import { handle, type Env } from '../../../../auth/worker/src/index';
import { accountSecrets, MAX_PARTS, PART_BYTES, type WorkerAccount } from '../../src/access/auth';

const account = (i: number): WorkerAccount => ({
  file: `f-${i}`,
  key: 'k'.repeat(43),
  admin: false,
  id: String(i + 1),
});
const team = (n: number, name = 'github:person-'): [string, WorkerAccount][] =>
  Array.from({ length: n }, (_, i) => [`${name}${i}`, account(i)]);
const partsOf = (s: Record<string, string>) =>
  Array.from({ length: Number(s.ACCOUNTS_PARTS) }, (_, i) => s[`ACCOUNTS_${i + 1}`] as string);
const joined = (s: Record<string, string>) =>
  Object.fromEntries(partsOf(s).flatMap((p) => Object.entries(JSON.parse(p) as object)));

describe('the accounts as secrets of the sign-in service', () => {
  it('splits by bytes, keeps every account once and stays under the size', () => {
    const people = team(150, 'gitlab:git.example.com:josé.peña.ñandú-');
    const secrets = accountSecrets(people);
    expect(Number(secrets.ACCOUNTS_PARTS)).toBeGreaterThan(1);
    for (const part of partsOf(secrets)) expect(Buffer.byteLength(part)).toBeLessThanOrEqual(PART_BYTES);
    expect(Object.keys(secrets)).toHaveLength(Number(secrets.ACCOUNTS_PARTS) + 1);
    expect(joined(secrets)).toEqual(Object.fromEntries(people));
  });
  it('fills a part to the exact byte and moves to the next one with one byte more', () => {
    const two = team(2, 'github:ñ');
    const exact = Buffer.byteLength(JSON.stringify(Object.fromEntries(two)));
    expect(accountSecrets(two, exact).ACCOUNTS_PARTS).toBe('1');
    expect(accountSecrets(two, exact - 1).ACCOUNTS_PARTS).toBe('2');
    const one = JSON.stringify(Object.fromEntries(team(1)));
    expect(accountSecrets(team(1), Buffer.byteLength(one)).ACCOUNTS_1).toBe(one);
    expect(() => accountSecrets(team(1), Buffer.byteLength(one) - 1)).toThrow(/does not fit/);
  });
  it('an empty map is one empty part', () => {
    expect(accountSecrets([])).toEqual({ ACCOUNTS_PARTS: '1', ACCOUNTS_1: '{}' });
  });
  it('the same account twice, or too many parts, stop the build without naming anybody', () => {
    expect(() => accountSecrets([...team(1), ...team(1)])).toThrow(/twice/);
    const tooMany = () => accountSecrets(team(3), 200, 2);
    expect(tooMany).toThrow(/3 secrets/);
    expect(tooMany).not.toThrow(/person/);
    expect(MAX_PARTS).toBeLessThan(64);
  });
  it('a team that grows and then shrinks leaves parts that the service no longer reads', async () => {
    const SITE = 'https://wrapped.example.org';
    const big = accountSecrets(team(200));
    const small = accountSecrets(team(3));
    // A deployment keeps the secrets it does not name: the parts of the bigger team stay.
    const env: Env = {
      ALLOWED_ORIGINS: SITE,
      GITHUB_CLIENT_ID: 'Iv1',
      GITHUB_CLIENT_SECRET: 's',
      RATE_LIMIT_PER_MINUTE: '0',
      ...big,
      ...small,
    };
    expect(Object.keys(env).filter((k) => /^ACCOUNTS_\d/.test(k)).length).toBeGreaterThan(Number(env.ACCOUNTS_PARTS));
    const ask = async (i: number) => {
      const user = async () =>
        new Response(JSON.stringify({ app: { client_id: 'Iv1' }, user: { login: `person-${i}`, id: i + 1 } }));
      const req = new Request('https://auth.example/key', {
        method: 'POST',
        headers: { Origin: SITE, Authorization: 'Bearer t', 'Content-Type': 'application/json' },
        body: '{"provider":"github"}',
      });
      return (await handle(req, env, user as unknown as typeof fetch)).status;
    };
    expect(await ask(2)).toBe(200);
    expect(await ask(150)).toBe(404);
  });
});
