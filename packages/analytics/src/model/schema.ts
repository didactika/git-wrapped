import type { ColumnType, Column, Row } from './schema.types';

export const TABLE_NAMES = [
  'instance',
  'person',
  'account',
  'repository',
  'language',
  'commit',
  'commit_language',
  'pull_request',
  'review',
  'issue',
  'pipeline',
  'period_stats',
] as const;
export type TableName = (typeof TABLE_NAMES)[number];
export interface TableSpec {
  columns: Column[];
  key: string[];
  refs?: { columns: string[]; table: TableName; to: string[] }[];
  indexes?: string[][];
}
export interface Model {
  instance: string;
  rows: Record<TableName, Row[]>;
}
export type Counts = Record<TableName, number>;

/** Longest length, in characters, of each kind of text. */
export const MAX_LENGTH: Record<'id' | 'name' | 'short' | 'hash' | 'text', number> = {
  id: 64,
  name: 255,
  short: 100,
  hash: 32,
  text: 10000,
};

const c = (name: string, type: ColumnType, optional?: boolean): Column => ({
  name,
  type,
  ...(optional ? { optional } : {}),
});
const person = (column = 'person_id') => ({ columns: [column], table: 'person' as const, to: ['id'] });
const repository = { columns: ['repository'], table: 'repository' as const, to: ['name'] };

/** In order of dependency: a table only references earlier ones. */
export const TABLES: Record<TableName, TableSpec> = {
  instance: { columns: [c('title', 'name')], key: [] },
  person: { columns: [c('id', 'id'), c('name', 'name')], key: ['id'] },
  account: {
    columns: [
      c('uid', 'hash'),
      c('person_id', 'id'),
      c('platform', 'short'),
      c('host', 'name', true),
      c('login', 'name'),
    ],
    key: ['uid'],
    refs: [person()],
    indexes: [['person_id'], ['platform', 'login']],
  },
  repository: { columns: [c('name', 'name')], key: ['name'] },
  language: { columns: [c('name', 'short')], key: ['name'] },
  commit: {
    columns: [
      c('repository', 'name'),
      c('sha', 'id'),
      c('person_id', 'id'),
      c('committed_at', 'time'),
      c('additions', 'int'),
      c('deletions', 'int'),
      c('changed_files', 'int'),
      c('is_merge', 'bool'),
      c('message', 'text', true),
    ],
    key: ['repository', 'sha'],
    refs: [repository, person()],
    indexes: [['person_id', 'committed_at'], ['committed_at']],
  },
  commit_language: {
    columns: [c('repository', 'name'), c('sha', 'id'), c('language', 'short'), c('line_count', 'int')],
    key: ['repository', 'sha', 'language'],
    refs: [
      { columns: ['repository', 'sha'], table: 'commit', to: ['repository', 'sha'] },
      { columns: ['language'], table: 'language', to: ['name'] },
    ],
    indexes: [['language']],
  },
  pull_request: {
    columns: [
      c('repository', 'name'),
      c('number', 'int'),
      c('person_id', 'id'),
      c('state', 'short'),
      c('created_at', 'time'),
      c('merged_at', 'time', true),
      c('closed_at', 'time', true),
      c('first_review_at', 'time', true),
      c('additions', 'int'),
      c('deletions', 'int'),
    ],
    key: ['repository', 'number'],
    refs: [repository, person()],
    indexes: [['person_id'], ['created_at']],
  },
  review: {
    columns: [
      c('uid', 'hash'),
      c('repository', 'name'),
      c('number', 'int'),
      c('pull_request_number', 'int', true),
      c('reviewer_id', 'id'),
      c('author_id', 'id', true),
      c('submitted_at', 'time'),
      c('state', 'short'),
    ],
    key: ['uid'],
    refs: [
      repository,
      person('reviewer_id'),
      person('author_id'),
      { columns: ['repository', 'pull_request_number'], table: 'pull_request', to: ['repository', 'number'] },
    ],
    indexes: [['reviewer_id'], ['author_id'], ['repository', 'pull_request_number']],
  },
  issue: {
    columns: [
      c('repository', 'name'),
      c('number', 'int'),
      c('person_id', 'id'),
      c('created_at', 'time'),
      c('closed_at', 'time', true),
    ],
    key: ['repository', 'number'],
    refs: [repository, person()],
    indexes: [['person_id']],
  },
  pipeline: {
    columns: [
      c('uid', 'hash'),
      c('repository', 'name'),
      c('person_id', 'id'),
      c('ran_at', 'time'),
      c('status', 'short'),
      c('duration_seconds', 'int', true),
      c('fixed', 'bool'),
    ],
    key: ['uid'],
    refs: [repository, person()],
    indexes: [['person_id'], ['repository', 'ran_at']],
  },
  period_stats: {
    columns: [
      c('person_id', 'id'),
      c('period_label', 'short'),
      c('start_date', 'short'),
      c('end_date', 'short'),
      c('commits', 'int'),
      c('additions', 'int'),
      c('deletions', 'int'),
      c('changed_files', 'int'),
      c('repositories', 'int'),
      c('active_days', 'int'),
      c('longest_streak', 'int'),
      c('pull_requests_opened', 'int', true),
      c('pull_requests_merged', 'int', true),
      c('reviews_given', 'int', true),
      c('reviews_received', 'int', true),
      c('issues_opened', 'int', true),
      c('issues_closed', 'int', true),
      c('pipelines', 'int', true),
      c('success_percent', 'num', true),
    ],
    key: ['person_id', 'period_label'],
    refs: [person()],
  },
};

export const counts = (m: Model): Counts => Object.fromEntries(TABLE_NAMES.map((t) => [t, m.rows[t].length])) as Counts;
