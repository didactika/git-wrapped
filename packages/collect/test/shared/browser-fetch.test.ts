import { afterEach, expect, it, vi } from 'vitest';
import { GitHub } from '../../src/providers/github';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('calls the global fetch as a browser demands: never as a method of another object', async () => {
  vi.stubGlobal('fetch', async function (this: unknown) {
    if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
    return new Response(JSON.stringify({ data: { viewer: { login: 'ana', id: 'U1', name: null } } }), {
      headers: { 'content-type': 'application/json' },
    });
  });
  await expect(new GitHub({ token: 't' }).viewer()).resolves.toMatchObject({ login: 'ana' });
});
