/** Tipos compartidos por todos los paquetes. Todo son datos planos serializables a JSON. */

/** Plataforma de una cuenta: cualquiera del catálogo (véase `PLATFORMS`). */
export type Platform = string;

export interface Account {
  platform: Platform;
  /** Instancia, por ejemplo gitlab.fbr.group. Vacío para github.com. */
  host?: string;
  login: string;
  /** Solo Azure DevOps: inquilino (`tid`) y objeto (`oid`) de Microsoft Entra ID, con los que se inicia sesión. No se publican. */
  tenant?: string;
  subject?: string;
}

export interface Person {
  id: string;
  name: string;
  accounts: Account[];
  /** Nombres o usuarios alternativos con los que aparece en commits sin cuenta. */
  aliases?: string[];
  /** Idioma preferido, por ejemplo "es". */
  lang?: string;
}

export interface CommitEvent {
  repo: string;
  sha: string;
  /** ISO 8601 en UTC. */
  date: string;
  additions: number;
  deletions: number;
  files: number;
  message: string;
  /** Líneas añadidas por lenguaje, cuando se conocen con exactitud. */
  langs?: Record<string, number>;
  merge?: boolean;
}

export interface PullEvent {
  repo: string;
  number: number;
  createdAt: string;
  mergedAt?: string | null;
  closedAt?: string | null;
  state: 'open' | 'merged' | 'closed';
  additions: number;
  deletions: number;
  /** Usuarios que revisaron este cambio. */
  reviewers: string[];
  firstReviewAt?: string | null;
}

export interface ReviewEvent {
  repo: string;
  pr: number;
  date: string;
  state: string;
  /** Usuario autor del cambio revisado. */
  author: string;
}

export interface IssueEvent {
  repo: string;
  number: number;
  createdAt: string;
  closedAt?: string | null;
}

export interface PipelineEvent {
  repo: string;
  date: string;
  status: 'success' | 'failed' | 'other';
  durationSec?: number;
  /** Verdadero si este pipeline devolvió el verde tras uno roto. */
  fixed?: boolean;
}

/** Datos de impacto aportados por un proveedor opcional (por ejemplo Moodle). */
export interface ImpactData {
  accounts: number;
  teachers?: number;
  students?: number;
  sites?: number;
  countries?: number;
  courses?: number;
  actions?: number;
  topPlugin?: { name: string; accounts: number; monthly: number[] };
  hoursCovered?: number;
  firstUse?: string;
  lastUse?: string;
  peakHour?: string;
}

export interface PersonEvents {
  commits: CommitEvent[];
  pulls: PullEvent[];
  reviews: ReviewEvent[];
  issues: IssueEvent[];
  pipelines: PipelineEvent[];
  impact?: ImpactData | null;
  /** Indica que las líneas por lenguaje son una estimación. */
  langsEstimated?: boolean;
}

export const emptyEvents = (): PersonEvents => ({
  commits: [],
  pulls: [],
  reviews: [],
  issues: [],
  pipelines: [],
  impact: null,
});

export type PeriodMode =
  | 'calendar-year'
  | 'rolling-12-months'
  | 'half-year'
  | 'quarter'
  | 'three-years'
  | 'custom';

export interface PeriodConfig {
  mode: PeriodMode;
  year?: number;
  /** MM-DD, solo con mode custom. */
  start?: string;
  months?: number;
  compare_previous?: boolean;
}

export interface ResolvedPeriod {
  start: string;
  end: string;
  prevStart: string;
  prevEnd: string;
  months: number;
  label: string;
}
