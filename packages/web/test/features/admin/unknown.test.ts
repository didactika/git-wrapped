import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { draftsFromRaw, isSelf } from '../../../src/features/admin/sign-in/auth';
import { applyOps, type Op } from '../../../src/features/admin/shared/ops';
import {
  editedSource,
  knownSource,
  mergeAuth,
  publishedAuth,
  slots,
  splitAuth,
} from '../../../src/features/admin/shared/unknown';
import { authPatch } from '../../../src/features/auth/draft';

const UNKNOWN_SOURCE = `  - type: tangled # our own server
    url: https://git.acme.test
    owners: [core, web]
    token_env: GITEA_TOKEN
    repos: { include: ["*"], exclude: [old_*] }
`;
const UNKNOWN_PROVIDER = `    - type: tangled # keep me
      host: git.acme.test
      client_id: gitea-id
      scopes: [read]
`;
const FILE = `title: Acme Wrapped
sources:
  - type: github
    org: acme
${UNKNOWN_SOURCE}  - type: gitlab
    groups: [tools]
auth:
  providers:
    - { type: github, client_id: Iv1.a, proxy: "https://auth.acme.test" }
${UNKNOWN_PROVIDER}    - { type: gitlab, host: gitlab.acme.test, client_id: gl }
`;

type Cfg = { sources: Record<string, unknown>[]; auth: { providers: Record<string, unknown>[] } };
const before = parse(FILE) as Cfg;
const set = (key: string, value: unknown): Op => ({ k: 'set', file: 'config', key, value });

describe('sources and providers of an unknown type', () => {
  it('stay identical and in place when another source is edited', () => {
    const next = [...before.sources];
    next[0] = { ...next[0], org: 'acme-two' };
    const out = applyOps(FILE, [set('sources', next)], 'config');
    expect((parse(out) as Cfg).sources[0]).toMatchObject({ org: 'acme-two' });
    expect((parse(out) as Cfg).sources[1]).toEqual(before.sources[1]);
    expect(out).toContain(UNKNOWN_SOURCE);
    expect(knownSource(before.sources[1])).toBe(false);
  });
  it('stay identical when a source is removed or something unrelated changes', () => {
    const out = applyOps(FILE, [set('sources', before.sources.slice(1)), set('title', 'Other')], 'config');
    expect((parse(out) as Cfg).sources[0]).toEqual(before.sources[1]);
    expect(out).toContain(UNKNOWN_SOURCE);
  });
  it('are left out of the forms and written back in their place when another provider is edited', () => {
    const { known, kept } = splitAuth(before.auth);
    const drafts = draftsFromRaw(known);
    expect(drafts.map((d) => d.type)).toEqual(['github', 'gitlab']);
    drafts[1] = { ...drafts[1]!, clientId: 'gl-new' };
    const auth = mergeAuth(authPatch(drafts).auth as Record<string, unknown>, before.auth, kept);
    const out = applyOps(FILE, [set('auth', auth)], 'config');
    const after = (parse(out) as Cfg).auth.providers;
    expect(after.map((p) => p.type)).toEqual(['github', 'tangled', 'gitlab']);
    expect(after[1]).toEqual(before.auth.providers[1]);
    expect(after[2]).toMatchObject({ client_id: 'gl-new', order: 3 });
    expect(out).toContain(UNKNOWN_PROVIDER);
  });
  it('keep their place when the known ones are removed', () => {
    const { kept } = splitAuth(before.auth);
    expect(slots(0, kept)).toEqual([{ kept: before.auth.providers[1] }]);
    expect(mergeAuth({ providers: [] }, before.auth, kept).providers).toEqual([before.auth.providers[1]]);
  });
  it('survive when only the published configuration is known', () => {
    const section = publishedAuth({ providers: [{ type: 'tangled', clientId: 'x', host: 'git.acme.test' }] } as never);
    expect(splitAuth(section).kept[0]?.entry).toMatchObject({ type: 'tangled', client_id: 'x', host: 'git.acme.test' });
  });
});

describe('what the forms do not show is carried over', () => {
  it('keeps the fields of a source the form does not edit', () => {
    const before = { type: 'github', org: 'acme', host: 'github.acme.test', repos: { include: ['*'], later: 1 } };
    expect(editedSource(before, { type: 'github', org: 'two' }, { include: ['a*'] })).toEqual({
      type: 'github',
      org: 'two',
      host: 'github.acme.test',
      repos: { include: ['a*'], later: 1 },
    });
  });
  it('keeps tenant and subject of an account when the person is edited from the published data', () => {
    const file = `people:
  - id: eva
    name: Eva
    accounts:
      - { platform: azure-devops, login: eva@acme.test, tenant: 11111111-1111-1111-1111-111111111111, subject: 22222222-2222-2222-2222-222222222222 }
`;
    const out = applyOps(
      file,
      [
        {
          k: 'upsert',
          file: 'config',
          key: 'people',
          id: 'eva',
          value: { id: 'eva', name: 'Eva B', accounts: [{ platform: 'azure-devops', login: 'eva@acme.test' }] },
        },
      ],
      'config',
    );
    expect((parse(out) as { people: unknown[] }).people[0]).toEqual({
      ...(parse(file) as { people: object[] }).people[0],
      name: 'Eva B',
    });
  });
});

describe('the administrator that is you', () => {
  it('looks at the platform of the session', () => {
    const github = { provider: 'github', login: 'Ana' } as const;
    const gitlab = { provider: 'gitlab', login: 'ana', host: 'gitlab.com' } as const;
    expect([isSelf('ana', github), isSelf('gitlab.com/ana', github)]).toEqual([true, false]);
    expect([isSelf('ana', gitlab), isSelf('gitlab.com/ana', gitlab), isSelf('codeberg.org/ana', gitlab)]).toEqual([
      false,
      true,
      false,
    ]);
  });
});

describe('every platform of the catalogue is known', () => {
  it('a Gitea source and a Gitea provider are edited by the forms, not kept aside', () => {
    expect(knownSource({ type: 'gitea', host: 'git.acme.test', owners: ['core'] })).toBe(true);
    const { known, kept } = splitAuth({ providers: [{ type: 'gitea', host: 'git.acme.test', client_id: 'x' }] });
    expect(kept).toEqual([]);
    expect(draftsFromRaw(known)).toEqual([
      expect.objectContaining({ type: 'gitea', host: 'git.acme.test', clientId: 'x' }),
    ]);
  });
});
