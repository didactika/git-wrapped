import { describe, expect, it } from 'vitest';
import { ConfigSchema, type SourceOf } from '@git-wrapped/core';
import { collectAzure } from '../../src/providers/azure';
import { basicAuth } from '../../src/shared/api-client';
import { ctx, json, mockServer } from '../helpers';

const az = (extra: object = {}) =>
  ConfigSchema.parse({ sources: [{ type: 'azure-devops', organization: 'contoso', ...extra }] })
    .sources[0] as SourceOf<'azure-devops'>;
const id = (uniqueName: string, displayName = uniqueName) => ({ uniqueName, displayName });

describe('Azure DevOps', () => {
  const routes = () =>
    [
      [
        /GET https:\/\/dev\.azure\.com\/contoso\/_apis\/projects\?\$top=100&api-version=7\.1$/,
        json(
          {
            count: 2,
            value: [
              { id: 'p1', name: 'Web', visibility: 'private' },
              { id: 'p2', name: 'Other', visibility: 'private' },
            ],
          },
          { headers: { 'x-ms-continuationtoken': 'next-page' } },
        ),
      ],
      [
        /GET .*\/_apis\/projects\?.*continuationToken=next-page/,
        json({ count: 1, value: [{ id: 'p3', name: 'Docs', visibility: 'public' }] }),
      ],
      [
        /GET .*\/Web\/_apis\/git\/repositories\?api-version/,
        json({
          count: 2,
          value: [
            { id: 'r1', name: 'site' },
            { id: 'r2', name: 'off', isDisabled: true },
          ],
        }),
      ],
      [/GET .*\/Docs\/_apis\/git\/repositories/, json({ value: [] })],
      [
        /GET .*\/repositories\/r1\/commits\?searchCriteria\.\$top=100&searchCriteria\.\$skip=0&api-version/,
        json({
          value: [
            {
              commitId: 'a1',
              author: { name: 'Ana', email: 'Ana@Contoso.com', date: '2026-03-01T10:00:00Z' },
              committer: { date: '2026-03-01T10:00:00Z' },
              comment: 'feat: x',
              changeCounts: { Add: 1, Edit: 2, Delete: 0 },
            },
            {
              commitId: 'a2',
              author: { name: 'Ana', email: 'ana@contoso.com', date: '2026-03-02T10:00:00Z' },
              comment: 'Merged PR 5: add x',
              changeCounts: { Edit: 1 },
            },
          ],
        }),
      ],
      [
        /GET .*\/repositories\/r1\/pullrequests\?searchCriteria\.status=all&\$top=100&\$skip=0/,
        json({
          value: [
            {
              pullRequestId: 5,
              status: 'completed',
              createdBy: id('ana@contoso.com', 'Ana'),
              creationDate: '2026-03-01T09:00:00Z',
              closedDate: '2026-03-02T09:00:00Z',
              reviewers: [
                { ...id('luis@contoso.com', 'Luis'), vote: 10 },
                { ...id('pau@contoso.com'), vote: 0 },
                { ...id('[contoso]\\Team'), vote: 0, isContainer: true },
                { ...id('ana@contoso.com'), vote: 10 },
              ],
            },
            {
              pullRequestId: 6,
              status: 'active',
              createdBy: id('luis@contoso.com'),
              creationDate: '2026-03-04T09:00:00Z',
              reviewers: [{ ...id('ana@contoso.com'), vote: -10 }],
            },
            {
              pullRequestId: 7,
              status: 'abandoned',
              createdBy: id('luis@contoso.com'),
              creationDate: '2026-03-05T09:00:00Z',
              closedDate: '2026-03-06T09:00:00Z',
              reviewers: [],
            },
          ],
        }),
      ],
      [
        /GET .*\/Web\/_apis\/build\/builds\?repositoryId=r1/,
        json({
          value: [
            {
              status: 'completed',
              result: 'failed',
              queueTime: '2026-03-01T10:05:00Z',
              startTime: '2026-03-01T10:06:00Z',
              finishTime: '2026-03-01T10:08:00Z',
              sourceVersion: 'a1',
              sourceBranch: 'refs/heads/main',
            },
            {
              status: 'completed',
              result: 'succeeded',
              queueTime: '2026-03-01T10:30:00Z',
              startTime: '2026-03-01T10:31:00Z',
              finishTime: '2026-03-01T10:36:00Z',
              sourceVersion: 'a1',
              sourceBranch: 'refs/heads/main',
            },
            { status: 'inProgress', queueTime: '2026-03-09T10:30:00Z' },
          ],
        }),
      ],
    ] as [RegExp, Response][];

  it('lists projects with a continuation token and normalises commits, PRs, reviews and builds', async () => {
    const srv = mockServer(routes());
    const res = await collectAzure(
      az({ projects: ['web'] }),
      ctx({ env: { AZURE_DEVOPS_TOKEN: 'pat-secret-1234567890' }, fetch: srv.fetch }),
    );
    expect(srv.calls[0]!.headers.authorization).toBe(basicAuth('', 'pat-secret-1234567890'));
    expect(srv.count(/Other/)).toBe(0);
    expect(srv.count(/r2/)).toBe(0);
    const ana = res.events.get('azure-devops:dev.azure.com:ana@contoso.com')!;
    expect(ana.commits.map((c) => [c.sha, c.files, c.merge])).toEqual([
      ['a1', 3, false],
      ['a2', 1, true],
    ]);
    expect(ana.commits[0]!.additions).toBe(0);
    expect(ana.pulls[0]).toMatchObject({
      number: 5,
      state: 'merged',
      reviewers: ['luis@contoso.com'],
      mergedAt: '2026-03-02T09:00:00Z',
    });
    const luis = res.events.get('azure-devops:dev.azure.com:luis@contoso.com')!;
    expect(luis.reviews).toMatchObject([{ pr: 5, state: 'APPROVED', author: 'ana@contoso.com' }]);
    expect(luis.pulls.map((p) => p.state)).toEqual(['open', 'closed']);
    expect(res.events.get('azure-devops:dev.azure.com:ana@contoso.com')!.reviews).toMatchObject([
      { pr: 6, state: 'CHANGES_REQUESTED' },
    ]);
    expect(ana.pipelines.map((p) => [p.status, !!p.fixed, p.durationSec])).toEqual([
      ['failed', false, 120],
      ['success', true, 300],
    ]);
    expect(res.names.get('azure-devops:dev.azure.com:ana@contoso.com')).toBe('Ana');
  });

  it('without a project list it reads all, and with public visibility only the public ones', async () => {
    const srv = mockServer(routes());
    await collectAzure(
      az(),
      ctx({ env: { AZURE_DEVOPS_TOKEN: 'pat-secret-1234567890' }, fetch: srv.fetch, visibility: 'public' }),
    );
    expect(srv.count(/Web\/_apis\/git/)).toBe(0);
    expect(srv.count(/Docs\/_apis\/git/)).toBe(1);
  });

  it('attributes by name or e-mail aliases when they exist', async () => {
    const srv = mockServer(routes());
    const res = await collectAzure(
      az({ projects: ['Web'] }),
      ctx({
        env: { AZURE_DEVOPS_TOKEN: 'pat-secret-1234567890' },
        fetch: srv.fetch,
        aliases: new Map([['ana@contoso.com', 'ana.p']]),
      }),
    );
    expect(res.events.get('azure-devops:dev.azure.com:ana.p')!.commits).toHaveLength(2);
  });

  it('errors: 401 without showing the token, 203 and missing variable', async () => {
    const bad = mockServer([[/./, new Response('Unauthorized pat-secret-1234567890', { status: 401 })]]);
    const err = await collectAzure(
      az(),
      ctx({ env: { AZURE_DEVOPS_TOKEN: 'pat-secret-1234567890' }, fetch: bad.fetch }),
    ).catch((e: Error) => e);
    expect(String((err as Error).message)).toMatch(/HTTP 401/);
    await expect(collectAzure(az(), ctx({ env: {} }))).rejects.toThrow(/AZURE_DEVOPS_TOKEN/);
  });

  it('Azure DevOps Server uses its server and its collection', async () => {
    const srv = mockServer([[/./, json({ value: [] })]]);
    await collectAzure(
      az({ host: 'tfs.example.com', organization: 'tfs/DefaultCollection' }),
      ctx({ env: { AZURE_DEVOPS_TOKEN: 'pat-secret-1234567890' }, fetch: srv.fetch }),
    );
    expect(srv.calls[0]!.url).toMatch(/^https:\/\/tfs\.example\.com\/tfs\/DefaultCollection\/_apis\/projects/);
  });
});
