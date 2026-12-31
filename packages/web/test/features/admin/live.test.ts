import { describe, expect, it } from 'vitest';
import {
  canSave,
  completeOps,
  demoApi,
  refusalOf,
  revisionOf,
  settingsApi,
  stepText,
} from '../../../src/features/admin/shared/live';
import type { Saved } from '../../../src/features/admin/shared/live.types';
import type { Session } from '../../../src/features/auth/session.types';

const session = (s: Partial<Session> = {}): Session => ({
  provider: 'github',
  login: 'ana',
  name: 'Ana',
  token: 't',
  expiresAt: Date.now() + 1000,
  ...s,
});
const saved = (settings = '', rules: string | null = null): Saved => ({ version: 'v1', settings, rules });
const published = {
  config:
    'title: T\nadmins: [ana, bea]\nexclude: [bot, ci@example.com]\npeople:\n  - id: ana\n    name: Ana\n    aliases: [ana@example.com, anita]\n',
  rules: 'badges:\n  - id: one\n',
};

describe('saving from the browser', () => {
  it('lets only a GitHub or GitLab session with a token save: never a personal link', () => {
    expect(canSave(session())).toBe(true);
    expect(canSave(session({ provider: 'gitlab' }))).toBe(true);
    expect(canSave(session({ provider: 'link', token: '' }))).toBe(false);
    expect(canSave(session({ provider: 'demo' }))).toBe(false);
    expect(canSave(session({ token: '' }))).toBe(false);
  });

  it('writes the list in view first where the settings do not hold it, without its addresses', () => {
    const ops = completeOps(
      [
        { k: 'add', file: 'config', key: 'admins', value: 'eva' },
        { k: 'del', file: 'config', key: 'exclude', value: 'bot' },
      ],
      saved('title: T\n'),
      published,
    );
    expect(ops.map((o) => [o.k, o.key])).toEqual([
      ['set', 'admins'],
      ['set', 'exclude'],
      ['add', 'admins'],
      ['del', 'exclude'],
    ]);
    expect((ops[0] as { value: unknown }).value).toEqual(['ana', 'bea']);
    expect((ops[1] as { value: unknown }).value).toEqual(['bot']);
    const people = completeOps(
      [{ k: 'upsert', file: 'config', key: 'people', id: 'eva', value: { id: 'eva', name: 'Eva' } }],
      saved(),
      published,
    );
    expect((people[0] as { value: unknown }).value).toEqual([{ id: 'ana', name: 'Ana', aliases: ['anita'] }]);
  });

  it('adds nothing where the settings already hold the list, or the change gives a whole value', () => {
    const add = { k: 'add', file: 'config', key: 'admins', value: 'eva' } as const;
    expect(completeOps([add], saved('admins: [ana]\n'), published)).toEqual([add]);
    const set = { k: 'set', file: 'config', key: 'title', value: 'U' } as const;
    expect(completeOps([set], saved(), published)).toEqual([set]);
  });

  it('keeps the published badges when the first one is saved', () => {
    const op = { k: 'upsert', file: 'rules', key: 'badges', id: 'two', value: { id: 'two' } } as const;
    expect(completeOps([op], saved(), published)).toEqual([
      { k: 'set', file: 'rules', key: 'badges', value: [{ id: 'one' }] },
      op,
    ]);
    expect(completeOps([op], saved('', 'badges: []\n'), published)).toEqual([op]);
  });

  it('names what each answer of the service means', () => {
    expect(refusalOf(409, { error: 'conflict', version: 'v2', settings: 'a: 1', rules: null })).toEqual({
      kind: 'conflict',
      latest: { version: 'v2', settings: 'a: 1', rules: null },
    });
    expect(refusalOf(403, { error: 'confirm_required' }).kind).toBe('confirm');
    expect(refusalOf(403, { error: 'recent_sign_in_required' }).kind).toBe('signin');
    expect(refusalOf(403, { error: 'last_admin' }).kind).toBe('lastAdmin');
    expect(refusalOf(400, { error: 'invalid_settings' }).kind).toBe('invalid');
    expect(refusalOf(403, { error: 'not_admin' }).kind).toBe('denied');
    expect(refusalOf(502, {}).kind).toBe('failed');
  });

  it('keeps the step at which the store failed and says what can be done', () => {
    expect(refusalOf(502, { error: 'store_unavailable', step: 'key' })).toEqual({ kind: 'failed', step: 'key' });
    expect(stepText('connect')).toBe('adm.live.unreachableText');
    for (const step of ['key', 'app', 'token']) expect(stepText(step)).toBe('adm.live.appText');
    for (const step of ['repository', 'read', 'write', undefined]) expect(stepText(step)).toBeUndefined();
  });

  it('sends the token, the platform and the proof of the sign-in, and asks to confirm only when told', async () => {
    const sent: { url: string; init: RequestInit }[] = [];
    const f = (async (url: string, init: RequestInit) => {
      sent.push({ url, init });
      return new Response('{"version":"v2"}');
    }) as unknown as typeof fetch;
    const api = settingsApi(
      'https://auth.example.com/',
      session({ provider: 'gitlab', host: 'git.example.com', signinProof: 'p' }),
      f,
    );
    expect(await api.save('v1', [], false)).toEqual({ ok: true, data: { version: 'v2' } });
    expect(sent[0]!.url).toBe('https://auth.example.com/admin/settings');
    expect(sent[0]!.init.headers).toMatchObject({
      Authorization: 'Bearer t',
      'X-Provider': 'gitlab',
      'X-Host': 'git.example.com',
      'X-Signin-Proof': 'p',
    });
    expect(sent[0]!.init.body).toBe('{"version":"v1","ops":[]}');
    await api.save('v1', [], true);
    expect(sent[1]!.init.body).toBe('{"version":"v1","ops":[],"confirm":true}');
  });

  it('reports a service that cannot be reached as failed', async () => {
    const api = settingsApi('https://auth.example.com', session(), (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch);
    expect(await api.read()).toEqual({ ok: false, refusal: { kind: 'failed' } });
  });

  it('reads what and who out of a message of the history', () => {
    expect(revisionOf('Settings: admins, people.eva (by github:ana)')).toEqual({
      what: 'admins, people.eva',
      who: 'ana',
    });
    expect(revisionOf('Seed')).toEqual({ what: 'Seed', who: '' });
  });
});

describe('the store of a demonstration', () => {
  it('saves, lists and restores in the tab of the visitor, without any request', async () => {
    const memory = new Map<string, string>();
    const store = {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, v),
    };
    const api = demoApi('title: Demo\n', 'visitor', store);
    expect(await api.save('1', [{ k: 'set', file: 'config', key: 'title', value: 'Mine' }], false)).toEqual({
      ok: true,
      data: { version: '2' },
    });
    expect(await demoApi('title: Demo\n', 'visitor', store).read()).toMatchObject({
      data: { version: '2', settings: 'title: Mine\n' },
    });
    const history = await api.history();
    expect(history.ok && history.data.entries.map((e) => e.message)).toEqual([
      'Settings: title (by visitor)',
      'Demonstration',
    ]);
    expect(await api.restore('1', '2', false)).toMatchObject({ ok: true });
    expect(await api.read()).toMatchObject({ data: { version: '3', settings: 'title: Demo\n' } });
    expect(await api.save('1', [], false)).toMatchObject({ ok: false, refusal: { kind: 'conflict' } });
  });
});
