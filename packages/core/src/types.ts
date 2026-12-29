/** Tipos compartidos por todos los paquetes. Todo son datos planos serializables a JSON. */

/** Plataforma de una cuenta: cualquiera del catálogo (véase `PLATFORMS`). */
export type Platform = string;

export interface Account {
  platform: Platform;
  /** Instancia, por ejemplo gitlab.fbr.group. Vacío para github.com. */
  host?: string;
  login: string;
  /** GitHub, GitLab y la familia de Gitea: identificador numérico de la cuenta. Fijado aquí, no cambia entre compilaciones. */
  id?: string;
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

export interface PersonEvents {
  commits: CommitEvent[];
  pulls: PullEvent[];
  reviews: ReviewEvent[];
  issues: IssueEvent[];
  pipelines: PipelineEvent[];
  /** Datos adicionales aportados por los módulos, por identificador de módulo. Son JSON plano. */
  ext?: Record<string, unknown>;
  /** Indica que las líneas por lenguaje son una estimación. */
  langsEstimated?: boolean;
}

export const emptyEvents = (): PersonEvents => ({
  commits: [],
  pulls: [],
  reviews: [],
  issues: [],
  pipelines: [],
  ext: {},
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
  /** MM-DD desde el que el año nuevo es el actual («calendar-year» sin «year»). Por defecto, 02-01. */
  rollover?: string;
}

export interface ResolvedPeriod {
  start: string;
  end: string;
  prevStart: string;
  prevEnd: string;
  months: number;
  label: string;
}
