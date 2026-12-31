export interface RankedItem {
  name: string;
  value: number;
}
export interface Stats {
  periodLabel: string;
  'volume.commits': number;
  'volume.additions': number;
  'volume.deletions': number;
  'volume.net': number;
  'volume.files': number;
  'volume.repos': number;
  'volume.activeDays': number;
  'volume.perDay': number;
  'volume.monthly': { month: string; commits: number }[];
  'rhythm.hours': number[];
  'rhythm.weekdays': number[];
  'rhythm.peakHour': number;
  'rhythm.nightPct': number;
  'rhythm.dawnPct': number;
  'rhythm.weekendPct': number;
  'rhythm.earliest': string | null;
  'rhythm.latest': string | null;
  'streak.longest': number;
  'streak.start': string | null;
  'streak.end': string | null;
  'calendar.days': Record<string, number>;
  'calendar.busiest': { date: string; commits: number } | null;
  'code.languages': { name: string; lines: number; pct: number }[];
  'code.languagesEstimated': boolean;
  /** Per language: repositories where it was written (with lines) and lines per month. Absent in earlier bundles. */
  'code.langDetail'?: Record<string, LangDetail>;
  'code.langCount': number;
  'code.repos': { name: string; commits: number; additions: number }[];
  'code.biggest': {
    sha: string;
    repo: string;
    additions: number;
    deletions: number;
    files: number;
    date: string;
    message: string;
  } | null;
  'code.deleteRatio': number;
  'code.avgLines': number;
  'text.words': { word: string; count: number }[];
  'text.types': { fix: number; feat: number; docs: number; refactor: number; other: number };
  'text.fixPct': number;
  'text.conventionalPct': number;
  'text.avgLen': number;
  'text.maxLen': number;
  'text.wip': number;
  'collab.prsOpened': number | null;
  'collab.prsMerged': number | null;
  /** Of the PRs opened in the period, how many are merged. Absent in bundles generated with earlier versions. */
  'collab.prsOpenedMerged'?: number | null;
  'collab.reviewsGiven': number | null;
  'collab.reviewsReceived': number | null;
  'collab.avgFirstReviewHours': number | null;
  'collab.network': { login: string; count: number }[] | null;
  'collab.issuesOpened': number | null;
  'collab.issuesClosed': number | null;
  'delivery.pipelines': number | null;
  'delivery.successPct': number | null;
  'delivery.fixed': number | null;
  /** Pipelines per month (green and failed). Absent in bundles generated with earlier versions. */
  'delivery.monthly'?: DeliveryMonth[] | null;
  /** Repositories with the most failed pipelines (up to 6). */
  'delivery.repos'?: DeliveryRepo[] | null;
  /** Time a pipeline took to go back to green after a broken one, in hours. */
  'delivery.recovery'?: DeliveryRecovery | null;
  /** Average duration of a pipeline, in seconds. */
  'delivery.avgDurationSec'?: number | null;
  /** First half against the second of the period; with the period in progress, of the days elapsed until `until`. */
  growth: { first: HalfStats; second: HalfStats; until?: string } | null;
  'burst.top20Share': number;
  trivia: {
    palindrome: boolean;
    sunday: boolean;
    newYear: boolean;
    christmas: boolean;
    newYearsEve: boolean;
    perseids: boolean;
    sameSecond: boolean;
    oneLineFix: boolean;
    maxRepoCommits: number;
    monthsWith20: number;
  };
  /** Data of the modules by module identifier (plain JSON). */
  ext: Record<string, unknown>;
}
export interface DeliveryMonth {
  month: string;
  ok: number;
  failed: number;
}
export interface DeliveryRepo {
  name: string;
  runs: number;
  failed: number;
}
export interface DeliveryRecovery {
  count: number;
  avgHours: number;
  medianHours: number;
  fastestHours: number;
  slowestHours: number;
}

export interface HalfStats {
  commits: number;
  avgFirstReviewHours: number | null;
  langCount: number;
}

export interface LangDetail {
  repos: { name: string; lines: number }[];
  monthly: { month: string; lines: number }[];
}
