import { describe, expect, it } from 'vitest';
import {
  credentialBindings,
  credentialHost,
  generateSealingKeys,
  isBinding,
  isStorableName,
  open,
  parseSealed,
  readPrivateKey,
  readPublicKey,
  seal,
  type SealedCredential,
} from '../../src';

const binding = { name: 'GITEA_TOKEN', type: 'gitea', host: 'git.example.com' };
const VALUE = 'synthetic-value-0123456789';

async function pair() {
  const made = await generateSealingKeys();
  return { ...made, to: await readPublicKey(made.publicKey), from: await readPrivateKey(made.privateKey) };
}
/** Changes one character of a base64url field, away from its end, where every bit counts. */
const flip = (s: string): string => `${s.slice(0, 2)}${s[2] === 'A' ? 'B' : 'A'}${s.slice(3)}`;
const code = (p: Promise<unknown>) =>
  p.then(
    () => 'opened',
    (e: { code: string; message: string }) => {
      expect(e.message).not.toContain(VALUE);
      expect(e.message).toContain('GITEA_TOKEN');
      return e.code;
    },
  );

describe('sealed credentials', () => {
  it('are opened by the private key of the pair and hold nothing in clear', async () => {
    const k = await pair();
    const a = await seal(VALUE, k.to, binding, new Date('2026-12-30T00:00:00Z'));
    const b = await seal(VALUE, k.to, binding);
    expect(a).toMatchObject({ v: 1, kid: k.kid, ...binding, saved: '2026-12-30T00:00:00.000Z' });
    expect(a.kid).toMatch(/^[0-9a-f]{16}$/);
    expect([a.iv === b.iv, a.epk === b.epk, a.ct === b.ct]).toEqual([false, false, false]);
    expect(JSON.stringify(a)).not.toContain(VALUE);
    expect(await open(a, [k.from], binding)).toBe(VALUE);
  });
  it('a key of several lines and any character come back as they were', async () => {
    const k = await pair();
    const text = '-----BEGIN KEY-----\nñ 🎉\n-----END KEY-----\n';
    expect(await open(await seal(text, k.to, binding), [k.from], binding)).toBe(text);
  });
  it('refuse any alteration', async () => {
    const k = await pair();
    const sealed = await seal(VALUE, k.to, binding);
    for (const field of ['ct', 'iv', 'epk'] as const)
      expect(await code(open({ ...sealed, [field]: flip(sealed[field]) }, [k.from], binding)), field).toBe(
        'credential.sealed',
      );
    expect(await code(open({ ...sealed, ct: '***' }, [k.from], binding))).toBe('credential.sealed');
  });
  it('are bound to the name, the type and the server, whatever the envelope says', async () => {
    const k = await pair();
    const sealed = await seal(VALUE, k.to, binding);
    for (const other of [{ host: 'attacker.example.com' }, { host: 'git.example.com:8443' }, { type: 'forgejo' }]) {
      const b = { ...binding, ...other };
      expect(await code(open({ ...sealed, ...other }, [k.from], b)), JSON.stringify(other)).toBe('credential.sealed');
    }
    await expect(
      open({ ...sealed, name: 'OTHER_TOKEN' }, [k.from], { ...binding, name: 'OTHER_TOKEN' }),
    ).rejects.toMatchObject({ code: 'credential.sealed' });
  });
  it('need the key of their identifier, the earlier one included during a rotation', async () => {
    const old = await pair();
    const now = await pair();
    const sealed = await seal(VALUE, old.to, binding);
    expect(await code(open(sealed, [now.from], binding))).toBe('credential.wrongKey');
    expect(await code(open(sealed, [], binding))).toBe('credential.wrongKey');
    expect(await open(sealed, [now.from, old.from], binding)).toBe(VALUE);
    // The identifier alone opens nothing: another key passing for it fails too.
    expect(await code(open({ ...sealed, kid: now.kid }, [now.from], binding))).toBe('credential.sealed');
  });
  it('refuse a version they do not know', async () => {
    const k = await pair();
    expect(await code(open({ ...(await seal(VALUE, k.to, binding)), v: 2 }, [k.from], binding))).toBe(
      'credential.version',
    );
  });
  it('the service cannot take a private key for its public one', async () => {
    const k = await pair();
    await expect(readPublicKey(k.privateKey)).rejects.toThrow();
    await expect(readPrivateKey(k.publicKey)).rejects.toThrow();
  });
  it('a stored text is read only when it is an envelope of that name', async () => {
    const k = await pair();
    const sealed: SealedCredential = await seal(VALUE, k.to, binding);
    expect(parseSealed(JSON.stringify(sealed), 'GITEA_TOKEN')).toEqual(sealed);
    for (const [text, name] of [
      [JSON.stringify(sealed), 'OTHER'],
      ['{}', 'GITEA_TOKEN'],
      ['not json', 'GITEA_TOKEN'],
      ['null', 'GITEA_TOKEN'],
    ] as const)
      expect(parseSealed(text, name)).toBeUndefined();
  });
});

describe('what may be saved', () => {
  it('never the keys of the instance, of its App, of its databases or of the service', () => {
    for (const name of [
      'WRAPPED_MASTER_KEY',
      'WRAPPED_MASTER_KEY_PREVIOUS',
      'GITHUB_APP_PRIVATE_KEY',
      'GITHUB_APP_ID',
      'GITHUB_CLIENT_SECRET',
      'ANALYTICS_PASSWORD',
      'SETTINGS_DATABASE_URL',
      'SETTINGS_APP_KEY',
      'ACCOUNTS',
      'ACCOUNTS_1',
      'CREDENTIALS_PRIVATE_KEY',
      'GITEA_TOKEN_FILE',
      'GW_APP_TOKEN',
      '../x',
      'A B',
      '',
      'x'.repeat(101),
    ]) {
      expect(isStorableName(name), name).toBe(false);
    }
    for (const name of ['GITHUB_TOKEN', 'GITLAB_TOKEN', 'REPO_TOKEN', 'GERRIT_USER', 'MY_SSH_KEY'])
      expect(isStorableName(name), name).toBe(true);
    expect(isBinding(binding)).toBe(true);
    for (const bad of [
      { host: '' },
      { host: 'Git.Example.com' },
      { host: 'a/b' },
      { type: 'Gitea' },
      { name: 'ANALYTICS_URL' },
    ])
      expect(isBinding({ ...binding, ...bad }), JSON.stringify(bad)).toBe(false);
  });
  it('knows the server of every kind of source', () => {
    expect(credentialHost({ type: 'github' })).toBe('github.com');
    expect(credentialHost({ type: 'bitbucket' })).toBe('bitbucket.org');
    expect(credentialHost({ type: 'gitlab', host: 'GitLab.Example.com' })).toBe('gitlab.example.com');
    expect(credentialHost({ type: 'git-remote', url: 'https://Git.example.com:8443/a/b.git' })).toBe(
      'git.example.com:8443',
    );
    expect(credentialHost({ type: 'git-remote', url: 'git@git.example.com:a/b.git' })).toBe('git.example.com');
    expect(credentialHost({ type: 'git-remote', url: 'ssh://git@git.example.com/a/b.git' })).toBe('git.example.com');
  });
  it('marks a name that sources of different servers share', () => {
    const one = { type: 'gitea', host: 'a.example.com', token_env: 'GITEA_TOKEN' };
    expect(credentialBindings([one, { ...one, owners: ['x'] }]).get('GITEA_TOKEN')).toMatchObject({
      host: 'a.example.com',
      shared: false,
    });
    expect(credentialBindings([one, { ...one, host: 'b.example.com' }]).get('GITEA_TOKEN')?.shared).toBe(true);
    expect(credentialBindings([one, { ...one, type: 'forgejo' }]).get('GITEA_TOKEN')?.shared).toBe(true);
    expect(
      credentialBindings([
        { type: 'git-remote', url: 'git@h.example.com:a.git', ssh_key_env: 'K', known_hosts_env: 'H' },
      ]).get('K')?.multiline,
    ).toBe(true);
  });
});
