/** What GitHub answers to the administration, with no network. */
import type { Page } from '../../utils/playwright.types.ts';

/** What the test asks GitHub to answer, and what the page asked of it. */
export interface GithubState {
  calls?: string[];
  runs?: { status?: string; conclusion?: string | null; [field: string]: unknown }[];
  noConfig?: boolean;
  config?: string;
  runsStatus?: number;
  dispatched?: number;
  step?: number;
}

/** What GitHub would answer, so that the flows run with no network. */
export function mockGithub(page: Page, state: GithubState = {}): Promise<void> {
  const config = [
    'title: Acme Wrapped',
    'languages: [es, en]',
    'timezone: Europe/Madrid',
    'period:',
    '  mode: calendar-year',
    'publish_on: "12-01"',
    'visibility: public',
    'people_mode: all-contributors',
    'history: all',
    'sources:',
    '  - type: github',
    '    org: acme',
    '    token_env: GITHUB_TOKEN',
    '    repos: { include: ["*"], exclude: [legacy_*], archived: false, forks: false }',
    'people: []',
    'exclude: [bot-1]',
    'admins:',
    '  - ana # the owner',
    'auth:',
    '  providers:',
    '    - { type: github, client_id: Iv1.test, proxy: "https://auth.example.org" }',
    '    - { type: gitlab, host: gitlab.example.com, client_id: gl-test, label: Acme GitLab, visible: false }',
    '',
  ].join('\n');
  const workflow = 'name: wrapped\non:\n  schedule: [{ cron: "0 5 * * 1" }]\n  workflow_dispatch:\n';
  const b64 = (s: string) => Buffer.from(s).toString('base64');
  state.calls = state.calls || [];
  state.runs = state.runs || [
    {
      id: 11,
      run_number: 41,
      status: 'completed',
      conclusion: 'success',
      event: 'schedule',
      created_at: new Date(Date.now() - 6 * 864e5).toISOString(),
      updated_at: new Date(Date.now() - 6 * 864e5 + 180000).toISOString(),
      html_url: 'https://github.com/acme/wrapped/actions/runs/11',
      actor: { login: 'github-actions[bot]' },
    },
    {
      id: 10,
      run_number: 40,
      status: 'completed',
      conclusion: 'failure',
      event: 'workflow_dispatch',
      created_at: new Date(Date.now() - 13 * 864e5).toISOString(),
      updated_at: new Date(Date.now() - 13 * 864e5 + 60000).toISOString(),
      html_url: 'https://github.com/acme/wrapped/actions/runs/10',
      actor: { login: 'ana' },
    },
  ];
  return page.route('https://api.github.com/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const m = req.method();
    state.calls!.push(`${m} ${p}`);
    const json = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(body),
      });
    if (m === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': '*',
        },
      });
    if (p === '/repos/acme/wrapped') return json({ default_branch: 'main' });
    if (p === '/repos/acme/wrapped/git/ref/heads/main') return json({ object: { sha: 'abc123' } });
    if (p === '/repos/acme/wrapped/git/refs' && m === 'POST') return json({}, 201);
    if (p === '/repos/acme/wrapped/pulls' && m === 'POST')
      return json({ html_url: 'https://github.com/acme/wrapped/pull/7' }, 201);
    if (p === '/repos/acme/wrapped/contents/config/wrapped.yml')
      return m === 'PUT'
        ? json({})
        : state.noConfig
          ? json({}, 404)
          : json({ content: b64(state.config || config), sha: 'cfg1', encoding: 'base64' });
    if (p === '/repos/acme/wrapped/contents/config/rules.yml') return m === 'PUT' ? json({}) : json({}, 404);
    if (p === '/repos/acme/wrapped/contents/.github/workflows/wrapped.yml')
      return json({ content: b64(workflow), sha: 'wf1', encoding: 'base64' });
    if (p === '/repos/acme/wrapped/actions/workflows/wrapped.yml/runs')
      return state.runsStatus ? json({}, state.runsStatus) : json({ workflow_runs: state.runs });
    if (p === '/repos/acme/wrapped/actions/workflows/wrapped.yml/dispatches') {
      state.dispatched = Date.now();
      state.runs = [
        {
          id: 12,
          run_number: 42,
          status: 'queued',
          conclusion: null,
          event: 'workflow_dispatch',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          html_url: 'https://github.com/acme/wrapped/actions/runs/12',
          actor: { login: 'ana' },
        },
        ...state.runs!,
      ];
      state.step = 0;
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }
    if (/^\/users\/[\w-]+$/.test(p))
      return /missing/.test(p)
        ? json({ message: 'Not Found' }, 404)
        : json({ login: p.split('/').pop(), name: 'Zoe Tester' });
    return json({ message: 'unexpected' }, 500);
  });
}
