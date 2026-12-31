/** The installation token of a GitHub App expires: it is renewed in time, after a 401 and only once. */
import { describe, expect, it } from 'vitest';
import { redact } from '@git-wrapped/core';
import { GitHub } from '../../src/providers/github';
import type { RequestOptions } from '../../src/shared/http.types';
import type { TokenProvider } from '../../src/shared/token.types';
import { json } from '../helpers';

const HOUR = 3_600_000;

/** Fake clock, a provider that numbers the tokens and a server that records which one it was asked with. */
function setup(answer: (auth: string, n: number) => Response = () => json({ ok: true })) {
  let t = Date.parse('2026-05-01T10:00:00Z');
  const clock = {
    now: () => t,
    advance: (ms: number) => {
      t += ms;
    },
  };
  let issued = 0;
  const provider: TokenProvider = async () => {
    await new Promise((r) => setTimeout(r, 5));
    return { token: `token-${++issued}`, expiresAt: t + HOUR };
  };
  const used: string[] = [];
  const fetch = (async (_u: string, i?: RequestInit) => {
    const auth = new Headers(i?.headers).get('Authorization')!.replace('Bearer ', '');
    used.push(auth);
    return answer(auth, used.length);
  }) as typeof globalThis.fetch;
  const wait: RequestOptions = { now: clock.now, maxWaitSeconds: 3900, sleep: async (ms) => clock.advance(ms) };
  return { clock, used, gh: new GitHub({ token: provider, fetch, ...wait }), issued: () => issued };
}

describe('token renewal', () => {
  it('a new one is asked for when less than five minutes are left', async () => {
    const { gh, clock, used } = setup();
    await gh.rest('/a');
    clock.advance(HOUR - 6 * 60_000);
    await gh.rest('/b');
    clock.advance(2 * 60_000);
    await gh.rest('/c');
    expect(used).toEqual(['token-1', 'token-1', 'token-2']);
  });
  it('after a long wait on a limit, the retry carries a new token', async () => {
    const { gh, used } = setup((_a, n) =>
      n === 1 ? json({}, { status: 429, headers: { 'retry-after': '3500' } }) : json({ ok: true }),
    );
    await gh.rest('/a');
    expect(used).toEqual(['token-1', 'token-2']);
  });
  it('on a 401 it renews and repeats once, also in GraphQL', async () => {
    const good = setup((a) =>
      a === 'token-1' ? json({ message: 'Bad credentials' }, { status: 401 }) : json({ data: { ok: 1 } }),
    );
    await expect(good.gh.gql('{ x }', {})).resolves.toEqual({ ok: 1 });
    expect(good.used).toEqual(['token-1', 'token-2']);
    const bad = setup(() => json({ message: 'Bad credentials' }, { status: 401 }));
    await expect(bad.gh.rest('/a')).rejects.toThrow(/HTTP 401/);
    expect(bad.used).toEqual(['token-1', 'token-2']);
  });
  it('with several reads at once there is a single renewal', async () => {
    const expired = setup();
    await Promise.all([1, 2, 3, 4].map((n) => expired.gh.rest(`/${n}`)));
    expect(expired.issued()).toBe(1);
    expired.clock.advance(HOUR);
    await Promise.all([1, 2, 3, 4].map((n) => expired.gh.rest(`/${n}`)));
    expect(expired.issued()).toBe(2);
    const rejected = setup((a) => (a === 'token-1' ? json({}, { status: 401 }) : json({})));
    await Promise.all([1, 2, 3, 4].map((n) => rejected.gh.rest(`/${n}`)));
    expect(rejected.issued()).toBe(2);
  });
  it('an installation token received already made is not renewed and the error explains it', async () => {
    const answer = (async () => json({ message: 'Bad credentials' }, { status: 401 })) as typeof fetch;
    const fixed = new GitHub({ token: 'ghs_abcdefghijklmnopqrstuvwxyz', fetch: answer });
    await expect(fixed.rest('/a')).rejects.toThrow(/already made.*GITHUB_APP_PRIVATE_KEY/);
    const classic = new GitHub({ token: 'ghp_abcdefghijklmnopqrstuvwxyz', fetch: answer });
    await expect(classic.rest('/a')).rejects.not.toThrow(/already made/);
  });
  it('both formats of installation token are hidden', () => {
    for (const token of [
      'ghs_abcdefghijklmnopqrstuvwxyz0123456789',
      'ghs_123456_eyJhbGciOiJSUzI1NiJ9.eyJpc3MiOiIxMjMifQ.c2ln-bmF_0dXJl',
    ]) {
      expect(redact(`failure with ${token} while reading`)).toBe('failure with *** while reading');
    }
  });
});
