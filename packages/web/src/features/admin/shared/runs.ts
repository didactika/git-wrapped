import { parse } from 'yaml';
import type { Run, RunsResult, Stage } from './runs.types';

const API = 'https://api.github.com';
const REPO = /^(?!\.+\/)[\w.-]+\/(?!\.+$)[\w.-]+$/;
const FILE = /^[\w.-]+\.ya?ml$/;

export function stageOf(r: Pick<Run, 'status' | 'conclusion'>): Stage {
  if (r.status !== 'completed') return r.status === 'in_progress' ? 'running' : 'queued';
  return r.conclusion === 'success'
    ? 'success'
    : r.conclusion === 'cancelled' || r.conclusion === 'skipped'
      ? 'cancelled'
      : 'failed';
}

/** The latest executions of the workflow. Needs a session that can read the repository's actions. */
export async function listRuns(
  repo: string,
  workflow: string,
  token: string,
  f: typeof fetch = fetch,
  perPage = 8,
): Promise<RunsResult> {
  if (!REPO.test(repo) || !FILE.test(workflow)) return { ok: false, reason: 'notfound' };
  try {
    const res = await f(
      `${API}/repos/${repo}/actions/workflows/${encodeURIComponent(workflow)}/runs?per_page=${perPage}`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
    );
    if (!res.ok)
      return {
        ok: false,
        reason:
          res.status === 401
            ? 'unauthorized'
            : res.status === 403
              ? 'forbidden'
              : res.status === 404
                ? 'notfound'
                : 'other',
      };
    const j = (await res.json()) as { workflow_runs?: Record<string, unknown>[] };
    const runs = (j.workflow_runs ?? [])
      .map((r): Run => ({
        id: Number(r.id),
        number: Number(r.run_number),
        status: String(r.status ?? ''),
        conclusion: r.conclusion ? String(r.conclusion) : null,
        event: String(r.event ?? ''),
        createdAt: String(r.created_at ?? ''),
        updatedAt: String(r.updated_at ?? ''),
        url: /^https:\/\/github\.com\//.test(String(r.html_url)) ? String(r.html_url) : '',
        actor: (r.actor as { login?: string } | null)?.login ?? null,
      }))
      .filter((r) => Number.isFinite(r.id));
    return { ok: true, runs };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

/** The cron expressions of a workflow file (UTC), or an empty list. */
export function schedulesOf(workflowText: string): string[] {
  try {
    const doc = parse(workflowText) as { on?: { schedule?: { cron?: unknown }[] } | unknown } | null;
    const on = doc?.on as { schedule?: { cron?: unknown }[] } | undefined;
    return (on?.schedule ?? [])
      .map((s) => (typeof s?.cron === 'string' ? s.cron.trim() : ''))
      .filter((c) => c.split(/\s+/).length === 5);
  } catch {
    return [];
  }
}

export interface CronParts {
  minutes: number[];
  hours: number[];
  dom: number[] | null;
  months: number[] | null;
  dow: number[] | null;
}

function field(s: string, min: number, max: number): number[] | null {
  if (s === '*') return null;
  const out = new Set<number>();
  for (const part of s.split(',')) {
    const m = /^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/.exec(part);
    if (!m) return [];
    const step = m[2] ? Number(m[2]) : 1;
    if (step < 1) return [];
    let a = min;
    let b = max;
    if (m[1] !== '*') {
      const [x, y] = (m[1] as string).split('-');
      a = Number(x);
      b = y !== undefined ? Number(y) : m[2] ? max : a;
    }
    if (a < min || b > max || a > b) return [];
    for (let v = a; v <= b; v += step) out.add(v);
  }
  return [...out].sort((p, q) => p - q);
}

/** Reads a five-field cron. Returns null when it is not one this page understands. */
export function parseCron(cron: string): CronParts | null {
  const f = cron.trim().split(/\s+/);
  if (f.length !== 5) return null;
  const minutes = field(f[0] as string, 0, 59);
  const hours = field(f[1] as string, 0, 23);
  const dom = field(f[2] as string, 1, 31);
  const months = field(f[3] as string, 1, 12);
  let dow = field((f[4] as string).replace(/\b7\b/g, '0'), 0, 6);
  if ([minutes, hours, dom, months, dow].some((x) => x !== null && !x.length)) return null;
  if (dow) dow = [...new Set(dow)].sort();
  return {
    minutes: minutes ?? Array.from({ length: 60 }, (_, i) => i),
    hours: hours ?? Array.from({ length: 24 }, (_, i) => i),
    dom,
    months,
    dow,
  };
}

/** The next moment (UTC) after `from` at which the cron fires, looking up to two years ahead. */
export function nextRun(cron: string, from: Date): Date | null {
  const c = parseCron(cron);
  if (!c) return null;
  const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  for (let d = 0; d < 800; d++) {
    const day = new Date(start.getTime() + d * 86_400_000);
    if (c.months && !c.months.includes(day.getUTCMonth() + 1)) continue;
    const okDom = !c.dom || c.dom.includes(day.getUTCDate());
    const okDow = !c.dow || c.dow.includes(day.getUTCDay());
    // When both the day of the month and the day of the week are given, either one is enough.
    if (c.dom && c.dow ? !(okDom || okDow) : !(okDom && okDow)) continue;
    for (const h of c.hours)
      for (const m of c.minutes) {
        const t = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h, m));
        if (t.getTime() > from.getTime()) return t;
      }
  }
  return null;
}

export type Cadence = {
  kind: 'daily' | 'weekly' | 'monthly' | 'custom';
  hour: number;
  minute: number;
  dow?: number;
  dom?: number;
};
export function cadenceOf(cron: string): Cadence {
  const c = parseCron(cron);
  if (!c || c.hours.length !== 1 || c.minutes.length !== 1 || c.months) return { kind: 'custom', hour: 0, minute: 0 };
  const base = { hour: c.hours[0] as number, minute: c.minutes[0] as number };
  if (!c.dom && !c.dow) return { kind: 'daily', ...base };
  if (!c.dom && c.dow?.length === 1) return { kind: 'weekly', ...base, dow: c.dow[0] };
  if (c.dom?.length === 1 && !c.dow) return { kind: 'monthly', ...base, dom: c.dom[0] };
  return { kind: 'custom', ...base };
}

export const cronFor = (k: 'weekly' | 'monthly', hour = 5, dow = 1, dom = 1): string =>
  k === 'weekly' ? `0 ${hour} * * ${dow}` : `0 ${hour} ${dom} * *`;
