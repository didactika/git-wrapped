import type { CommitEvent, ImpactData, IssueEvent, PersonEvents, PipelineEvent, PullEvent, ReviewEvent } from './types';

/** Generador pseudoaleatorio determinista (el mismo resultado con la misma semilla). */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface Persona {
  id: string;
  name: string;
  login: string;
  /** Commits aproximados por año. */
  perYear: number;
  /** De 0 a 1: tendencia a trabajar de noche. */
  night: number;
  repos: string[];
  peers: string[];
}

const REPO_LANGS: Record<string, Record<string, number>> = {
  web: { TypeScript: 0.55, CSS: 0.2, HTML: 0.15, JavaScript: 0.1 },
  api: { PHP: 0.7, SQL: 0.1, Mustache: 0.1, JavaScript: 0.1 },
  tool: { Python: 0.8, Shell: 0.1, YAML: 0.1 },
  docs: { Markdown: 0.9, YAML: 0.1 },
};
const KINDS = ['fix', 'feat', 'feat', 'fix', 'docs', 'refactor', 'chore', 'test'];
const SUBJECTS = ['navigation tree', 'login form', 'report export', 'cache layer', 'strings', 'settings page', 'build pipeline', 'user list', 'permissions', 'dashboard', 'translations', 'tests', 'filters', 'icons'];

function pick<T>(r: () => number, arr: T[]): T { return arr[Math.floor(r() * arr.length)] as T; }

function isoAt(day: Date, hour: number, minute: number, second: number): string {
  const d = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, minute, second));
  return d.toISOString().replace('.000Z', 'Z');
}

/** Eventos sintéticos creíbles para una persona ficticia durante varios años. */
export function syntheticEvents(seed: number, persona: Persona, from: string, to: string, team = false): PersonEvents {
  const r = rng(seed);
  const commits: CommitEvent[] = [];
  const pulls: PullEvent[] = [];
  const reviews: ReviewEvent[] = [];
  const issues: IssueEvent[] = [];
  const pipelines: PipelineEvent[] = [];
  const perDay = persona.perYear / 365;
  const start = new Date(from + 'T00:00:00Z');
  const end = new Date(to + 'T00:00:00Z');
  let n = 0;
  for (let d = new Date(start); d <= end; d = new Date(d.getTime() + 86400000)) {
    const wd = (d.getUTCDay() + 6) % 7;
    const base = wd < 5 ? perDay * 1.55 : perDay * 0.28;
    const season = d.getUTCMonth() === 7 ? 0.35 : d.getUTCMonth() === 9 ? 1.5 : 1;
    const burst = r() < 0.04 ? 3 : 1;
    const count = r() < Math.min(0.92, base * season * 0.6) ? Math.max(1, Math.round(r() * base * season * 2.2 * burst)) : 0;
    for (let i = 0; i < count; i++) {
      const nightRoll = r() < persona.night;
      const hour = nightRoll ? (r() < 0.8 ? 21 + Math.floor(r() * 3) : Math.floor(r() * 4)) : 9 + Math.floor(r() * 9);
      const repo = persona.repos[Math.min(persona.repos.length - 1, Math.floor(Math.pow(r(), 1.8) * persona.repos.length))] as string;
      const kind = pick(r, KINDS);
      const size = r() < 0.08 ? 400 + Math.floor(r() * 1500) : 2 + Math.floor(Math.pow(r(), 2.2) * 120);
      const add = Math.floor(size * (0.55 + r() * 0.3));
      const del = Math.max(0, size - add);
      const type = repo.includes('docs') ? 'docs' : repo.includes('tool') ? 'tool' : repo.includes('api') || repo.includes('plugin') ? 'api' : 'web';
      const langs: Record<string, number> = {};
      for (const [k, v] of Object.entries(REPO_LANGS[type] as Record<string, number>)) langs[k] = Math.round(add * v);
      commits.push({
        repo, sha: (Math.floor(r() * 0xffffffff).toString(16) + (n++).toString(16)).padStart(12, '0'),
        date: isoAt(d, hour, Math.floor(r() * 60), Math.floor(r() * 60)),
        additions: add, deletions: del, files: 1 + Math.floor(r() * (size > 300 ? 40 : 5)),
        message: `${kind}: ${pick(r, SUBJECTS)}`, langs,
      });
    }
  }
  const mid = start.getTime() + (end.getTime() - start.getTime()) * 0.5;
  const nPr = Math.round(commits.length / 9);
  for (let i = 0; i < nPr; i++) {
    const c = commits[Math.floor(r() * commits.length)] as CommitEvent;
    const created = new Date(c.date);
    const late = created.getTime() > mid;
    const wait = (late ? 1 + r() * 7 : 2 + r() * 20) * 3600000;
    const reviewers = [pick(r, persona.peers), ...(r() < 0.4 ? [pick(r, persona.peers)] : [])];
    pulls.push({
      repo: c.repo, number: 100 + i, createdAt: c.date, state: r() < 0.9 ? 'merged' : 'closed',
      mergedAt: new Date(created.getTime() + wait + 3600000 * 3).toISOString().replace('.000Z', 'Z'),
      additions: c.additions, deletions: c.deletions, reviewers: [...new Set(reviewers)],
      firstReviewAt: new Date(created.getTime() + wait).toISOString().replace('.000Z', 'Z'),
    });
  }
  const nRev = Math.round(nPr * (0.9 + r()));
  for (let i = 0; i < nRev; i++) {
    const c = commits[Math.floor(r() * commits.length)] as CommitEvent;
    reviews.push({ repo: c.repo, pr: 500 + i, date: c.date, state: r() < 0.6 ? 'APPROVED' : 'COMMENTED', author: pick(r, persona.peers) });
  }
  for (let i = 0; i < Math.round(nPr / 3); i++) {
    const c = commits[Math.floor(r() * commits.length)] as CommitEvent;
    issues.push({ repo: c.repo, number: 900 + i, createdAt: c.date, closedAt: r() < 0.7 ? new Date(new Date(c.date).getTime() + r() * 40 * 86400000).toISOString().replace('.000Z', 'Z') : null });
  }
  let failedBefore = false;
  for (let i = 0; i < Math.round(commits.length / 3); i++) {
    const c = commits[Math.floor(r() * commits.length)] as CommitEvent;
    const failed = r() < 0.06;
    pipelines.push({ repo: c.repo, date: c.date, status: failed ? 'failed' : 'success', durationSec: 120 + Math.floor(r() * 400), fixed: !failed && failedBefore });
    failedBefore = failed;
  }
  let impact: ImpactData | null = null;
  if (team) {
    const accounts = 20000 + Math.floor(r() * 40000);
    const monthly = Array.from({ length: 12 }, (_, i) => Math.round(accounts * (0.12 + i * 0.075)));
    impact = {
      accounts, teachers: Math.round(accounts * 0.07), students: Math.round(accounts * 0.93), sites: 17, countries: 6, courses: 3200, actions: accounts * 40,
      topPlugin: { name: 'local_extendednav', accounts: Math.round(accounts * 0.26), monthly },
      hoursCovered: 24, firstUse: '01-01 00:04', lastUse: '12-31 23:58', peakHour: 'Tue 10:00',
    };
  }
  commits.sort((a, b) => a.date.localeCompare(b.date));
  return { commits, pulls, reviews, issues, pipelines, impact, langsEstimated: false };
}

export const DEMO_PERSONA: Persona = {
  id: 'demo', name: 'Demo Persona', login: 'demo-user', perYear: 1300, night: 0.34,
  repos: ['web-app', 'api-core', 'docs-site', 'tool-cli', 'web-admin', 'api-plugin'],
  peers: ['ana-dev', 'luis-ops', 'maria-qa', 'jun-ui', 'sam-docs', 'leo-api'],
};

const NAMES = ['Ana', 'Luis', 'María', 'Jun', 'Sam', 'Leo', 'Eva', 'Noa', 'Iván', 'Lea', 'Teo'];
const STATUS = ['activa', 'activa', 'activa', 'activa', 'activa', 'activa', 'pasada', 'pasada', 'puntual', 'puntual', 'puntual'] as const;

export interface OrgPerson { id: string; name: string; status: (typeof STATUS)[number]; events: PersonEvents }

/** Una organización ficticia con personas activas, pasadas y puntuales para el panel de administración. */
export function syntheticOrg(seed: number, from: string, to: string): OrgPerson[] {
  const r = rng(seed);
  return NAMES.map((n, i) => {
    const status = STATUS[i] as (typeof STATUS)[number];
    const persona: Persona = {
      id: `org-${i}`, name: `${n} (ejemplo)`, login: n.toLowerCase(),
      perYear: status === 'activa' ? 300 + Math.floor(r() * 1100) : status === 'pasada' ? 150 : 25,
      night: r() * 0.5, repos: DEMO_PERSONA.repos.slice(0, 2 + Math.floor(r() * 4)),
      peers: NAMES.filter((x) => x !== n).map((x) => x.toLowerCase()),
    };
    const f = status === 'pasada' ? from : status === 'puntual' ? `${to.slice(0, 4)}-04-01` : from;
    const t = status === 'pasada' ? `${to.slice(0, 4)}-05-31` : status === 'puntual' ? `${to.slice(0, 4)}-05-15` : to;
    return { id: persona.id, name: persona.name, status, events: syntheticEvents(seed + i * 17, persona, f < t ? f : from, f < t ? t : to) };
  });
}
