/** The credentials saved from the administration, as a build opens them. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  generateSealingKeys,
  parseConfig,
  readPublicKey,
  redact,
  seal,
  type SealedCredential,
} from '@git-wrapped/core';
import { openStored, secretValues, sourceStatuses, writeKeyPair } from '../../src/access/credentials';
import { buildFromConfig } from '../../src/pipeline';
import { readEffective } from '../../src/settings-store';

const VALUE = 'marker-saved-credential-4b81d0e6';
const made: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'gw-sealed-'));
  made.push(d);
  return d;
};
afterAll(() => {
  for (const d of made) rmSync(d, { recursive: true, force: true });
});

const cfg = parseConfig(
  'sources:\n  - { type: gitea, host: git.example.com, owners: [acme], token_env: ACME_TOKEN }\n',
);
const binding = { name: 'ACME_TOKEN', type: 'gitea', host: 'git.example.com' };
const keys = await generateSealingKeys();
const sealed = async (over: Partial<typeof binding> = {}, publicKey = keys.publicKey) =>
  seal(VALUE, await readPublicKey(publicKey), { ...binding, ...over });
const env = { CREDENTIALS_PRIVATE_KEY: keys.privateKey };
const codes = (l: { code: string }[]) => l.map((e) => e.code);
const says = (l: { message: string }[]) => {
  for (const e of l) {
    expect(e.message).toContain('ACME_TOKEN');
    expect(e.message).not.toContain(VALUE);
  }
};

describe('opening the saved credentials', () => {
  it('fills the variable a source declares, and marks its state', async () => {
    const got = await openStored(cfg, env, [await sealed()]);
    expect(got.env.ACME_TOKEN).toBe(VALUE);
    expect([...got.stored]).toEqual(['ACME_TOKEN']);
    expect(got.failed.concat(got.unused)).toEqual([]);
    expect(sourceStatuses(cfg, got.env, got.stored)[0]!.credentials).toEqual([
      { field: 'token_env', name: 'ACME_TOKEN', state: 'present', stored: true },
    ]);
  });
  it('the environment wins, a variable or a file, and then no key is asked for', async () => {
    const file = join(tmp(), 'token');
    writeFileSync(file, 'from-the-file\n');
    const one = await openStored(cfg, { ACME_TOKEN: 'from-the-environment' }, [await sealed()]);
    expect([one.env.ACME_TOKEN, one.stored.size, one.failed.length]).toEqual(['from-the-environment', 0, 0]);
    // As a build reads it: the file is already in the variable.
    const two = await openStored(cfg, { ACME_TOKEN: 'from-the-file', ACME_TOKEN_FILE: file }, [await sealed()]);
    expect(two.env.ACME_TOKEN).toBe('from-the-file');
  });
  it('the private key may come from a file, and an earlier one still opens during a rotation', async () => {
    const file = join(tmp(), 'key');
    writeFileSync(file, `${keys.privateKey}\n`);
    expect((await openStored(cfg, { CREDENTIALS_PRIVATE_KEY_FILE: file }, [await sealed()])).env.ACME_TOKEN).toBe(
      VALUE,
    );
    const next = await generateSealingKeys();
    const got = await openStored(
      cfg,
      { CREDENTIALS_PRIVATE_KEY: next.privateKey, CREDENTIALS_PRIVATE_KEY_PREVIOUS: keys.privateKey },
      [await sealed()],
    );
    expect(got.env.ACME_TOKEN).toBe(VALUE);
  });
  it('a missing, wrong or broken key and an altered envelope stop the build, naming the variable and never the value', async () => {
    const envelope = await sealed();
    const other = await generateSealingKeys();
    const altered: SealedCredential = {
      ...envelope,
      ct: `${envelope.ct.slice(0, 2)}${envelope.ct[2] === 'A' ? 'B' : 'A'}${envelope.ct.slice(3)}`,
    };
    for (const [e, list, code] of [
      [{}, [envelope], 'credential.noKey'],
      [{ CREDENTIALS_PRIVATE_KEY: other.privateKey }, [envelope], 'credential.wrongKey'],
      [env, [altered], 'credential.sealed'],
    ] as const) {
      const got = await openStored(cfg, e, list);
      expect(codes(got.failed)).toEqual([code]);
      expect(got.env.ACME_TOKEN).toBeUndefined();
      says(got.failed);
    }
    const broken = await openStored(cfg, { CREDENTIALS_PRIVATE_KEY: 'not-a-key' }, [envelope]);
    expect(codes(broken.failed)).toEqual(['credential.badKey']);
    expect(broken.failed[0]!.message).toContain('CREDENTIALS_PRIVATE_KEY');
    expect(broken.failed[0]!.message).not.toContain('not-a-key');
  });
  it('one saved for another server or type, or for a name two servers share, stays missing and is said', async () => {
    for (const over of [{ host: 'other.example.com' }, { type: 'forgejo' }]) {
      const got = await openStored(cfg, env, [await sealed(over)]);
      expect([got.env.ACME_TOKEN, codes(got.unused), got.failed]).toEqual([undefined, ['credential.otherServer'], []]);
      says(got.unused);
    }
    const two = parseConfig(
      'sources:\n  - { type: gitea, host: git.example.com, owners: [a], token_env: ACME_TOKEN }\n  - { type: gitea, host: other.example.com, owners: [a], token_env: ACME_TOKEN }\n',
    );
    const got = await openStored(two, env, [await sealed()]);
    expect([got.env.ACME_TOKEN, codes(got.unused)]).toEqual([undefined, ['credential.shared']]);
  });
  it('fills nothing no source declares, nor a key of the instance or of its database, whatever a source says', async () => {
    const odd = parseConfig(
      'sources:\n  - { type: gitea, host: git.example.com, owners: [a], token_env: WRAPPED_MASTER_KEY }\n  - { type: gitea, host: git.example.com, owners: [b], token_env: DB_SECRET }\nanalytics: { instance: a, password_env: DB_SECRET }\n',
    );
    const got = await openStored(odd, env, [
      await sealed({ name: 'WRAPPED_MASTER_KEY' }),
      await sealed({ name: 'DB_SECRET' }),
      await sealed({ name: 'UNDECLARED' }),
    ]);
    expect(got.stored.size).toBe(0);
    expect(Object.keys(got.env)).toEqual(['CREDENTIALS_PRIVATE_KEY']);
  });
  it('what was opened, and the private key, are secrets no message carries', async () => {
    await openStored(cfg, env, [await sealed()]);
    const hidden = secretValues(cfg, env);
    expect(redact(`failed with ${VALUE} and ${keys.privateKey}`, hidden)).toBe('failed with *** and ***');
  });
});

describe('a build with saved credentials', () => {
  async function instance(envelope: SealedCredential): Promise<string> {
    const dir = tmp();
    writeFileSync(
      join(dir, 'wrapped.yml'),
      'timezone: UTC\nperiod: { year: 2026 }\nsettings: { dir: saved }\nsources:\n  - { type: gitea, host: git.example.com, owners: [acme], token_env: ACME_TOKEN }\n',
    );
    mkdirSync(join(dir, 'saved', 'credentials'), { recursive: true });
    writeFileSync(join(dir, 'saved', 'settings.yml'), 'title: Team\n');
    writeFileSync(join(dir, 'saved', 'credentials', 'ACME_TOKEN.json'), JSON.stringify(envelope));
    return dir;
  }
  it('reads the envelopes of the folder of the settings and collects with the value', async () => {
    const dir = await instance(await sealed());
    expect(readEffective(join(dir, 'wrapped.yml'), {}).sealed).toHaveLength(1);
    const sent: string[] = [];
    const said: string[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (_: string, init?: RequestInit) => {
      sent.push(new Headers(init?.headers).get('authorization') ?? '');
      return new Response('{}', { status: 401 });
    }) as typeof fetch;
    try {
      await expect(
        buildFromConfig(join(dir, 'wrapped.yml'), { out: join(dir, 'site'), env, log: (m) => said.push(m) }),
      ).rejects.toThrow(/^(?![\s\S]*marker-saved)/);
    } finally {
      globalThis.fetch = real;
    }
    expect(sent[0]).toContain(VALUE);
    expect(said.join('\n')).not.toContain(VALUE);
  });
  it('stops before collecting when it cannot open one', async () => {
    const dir = await instance(await sealed());
    await expect(
      buildFromConfig(join(dir, 'wrapped.yml'), { out: join(dir, 'site'), env: {}, log: () => {} }),
    ).rejects.toMatchObject({ code: 'credential.noKey' });
  });
  it('a file that is no envelope stops it too', async () => {
    const dir = await instance(await sealed());
    writeFileSync(join(dir, 'saved', 'credentials', 'ACME_TOKEN.json'), '{}');
    expect(() => readEffective(join(dir, 'wrapped.yml'), {})).toThrow(/ACME_TOKEN/);
  });
});

describe('credentials keys', () => {
  it('writes the pair once, the private one for its owner alone, and says only the public one', async () => {
    const dir = join(tmp(), 'keys');
    const said: string[] = [];
    await writeKeyPair(dir, (m) => said.push(m));
    const publicKey = readFileSync(join(dir, 'credentials_public_key'), 'utf8').trim();
    const privateKey = readFileSync(join(dir, 'credentials_private_key'), 'utf8').trim();
    expect(statSync(join(dir, 'credentials_private_key')).mode & 0o777).toBe(0o600);
    expect(said.join('\n')).toContain(publicKey);
    expect(said.join('\n')).not.toContain(privateKey);
    await expect(writeKeyPair(dir, () => {})).rejects.toThrow(/not overwritten/);
    expect(readFileSync(join(dir, 'credentials_private_key'), 'utf8').trim()).toBe(privateKey);
    const got = await openStored(cfg, { CREDENTIALS_PRIVATE_KEY_FILE: join(dir, 'credentials_private_key') }, [
      await sealed({}, publicKey),
    ]);
    expect(got.env.ACME_TOKEN).toBe(VALUE);
  });
});
