import { TABLES, type TableName } from '../model/schema';
import type { Row, Value } from '../model/schema.types';
import type { Model } from '../model/schema';
import { hash } from '../model/text';

/** Tables that are nodes, and their label. `commit_language` is a relationship. */
export const NODE_LABELS = {
  instance: 'Instance',
  person: 'Person',
  account: 'Account',
  repository: 'Repository',
  language: 'Language',
  commit: 'Commit',
  pull_request: 'PullRequest',
  review: 'Review',
  issue: 'Issue',
  pipeline: 'Pipeline',
  period_stats: 'PeriodStats',
} as const satisfies Partial<Record<TableName, string>>;
export type NodeTable = keyof typeof NODE_LABELS;

export const REL_TYPES = [
  'HAS_ACCOUNT',
  'AUTHORED',
  'OPENED',
  'SUBMITTED',
  'OF',
  'ABOUT',
  'IN',
  'TRIGGERED',
  'HAS_STATS',
  'WRITTEN_IN',
  'USES',
  'CONTRIBUTED_TO',
  'REVIEWED',
] as const;
export type RelType = (typeof REL_TYPES)[number];

export interface GraphNode {
  table: NodeTable;
  uid: string;
  props: Row;
}
export interface GraphRel {
  type: RelType;
  from: string;
  to: string;
  props: Record<string, Value>;
}

/** Nodes and relationships of the model. Aggregated relationships (who works on what, who reviews whom) are derived here. */
export function graph(model: Model): { nodes: GraphNode[]; rels: GraphRel[] } {
  const uid = (t: NodeTable, ...key: Value[]) => hash(model.instance, t, ...(key as (string | number)[]));
  const nodes: GraphNode[] = [];
  for (const t of Object.keys(NODE_LABELS) as NodeTable[]) {
    for (const row of model.rows[t])
      nodes.push({ table: t, uid: uid(t, ...TABLES[t].key.map((k) => row[k]!)), props: row });
  }
  const rels = new Map<string, GraphRel>();
  const link = (type: RelType, from: string, to: string, props: Record<string, Value> = {}) => {
    const key = `${type} ${from} ${to}`;
    const found = rels.get(key);
    if (!found) {
      rels.set(key, { type, from, to, props });
      return;
    }
    // Counters of the aggregated relationships: they are added up and the dates span everything.
    for (const [k, v] of Object.entries(props)) {
      const old = found.props[k]!;
      if (k === 'first') found.props[k] = (v as Date) < (old as Date) ? v : old;
      else if (k === 'last') found.props[k] = (v as Date) > (old as Date) ? v : old;
      else found.props[k] = (old as number) + (v as number);
    }
  };
  const person = (id: Value) => uid('person', id);
  const repo = (name: Value) => uid('repository', name);
  const pull = (r: Row) => uid('pull_request', r.repository!, r.number!);

  for (const r of model.rows.account) link('HAS_ACCOUNT', person(r.person_id!), uid('account', r.uid!));
  for (const r of model.rows.commit) {
    const id = uid('commit', r.repository!, r.sha!);
    link('AUTHORED', person(r.person_id!), id);
    link('IN', id, repo(r.repository!));
    link(
      'CONTRIBUTED_TO',
      person(r.person_id!),
      repo(r.repository!),
      r.is_merge
        ? { commits: 0, additions: 0, deletions: 0, first: r.committed_at!, last: r.committed_at! }
        : {
            commits: 1,
            additions: r.additions!,
            deletions: r.deletions!,
            first: r.committed_at!,
            last: r.committed_at!,
          },
    );
  }
  for (const r of model.rows.commit_language) {
    link('WRITTEN_IN', uid('commit', r.repository!, r.sha!), uid('language', r.language!), { lines: r.line_count! });
    link('USES', repo(r.repository!), uid('language', r.language!), { lines: r.line_count! });
  }
  for (const r of model.rows.pull_request) {
    link('OPENED', person(r.person_id!), pull(r));
    link('IN', pull(r), repo(r.repository!));
  }
  for (const r of model.rows.review) {
    const id = uid('review', r.uid!);
    link('SUBMITTED', person(r.reviewer_id!), id);
    link('IN', id, repo(r.repository!));
    if (r.pull_request_number !== null) link('OF', id, uid('pull_request', r.repository!, r.pull_request_number!));
    if (r.author_id !== null) {
      link('ABOUT', id, person(r.author_id!));
      if (r.author_id !== r.reviewer_id) link('REVIEWED', person(r.reviewer_id!), person(r.author_id!), { reviews: 1 });
    }
  }
  for (const r of model.rows.issue) {
    const id = uid('issue', r.repository!, r.number!);
    link('OPENED', person(r.person_id!), id);
    link('IN', id, repo(r.repository!));
  }
  for (const r of model.rows.pipeline) {
    const id = uid('pipeline', r.uid!);
    link('TRIGGERED', person(r.person_id!), id);
    link('IN', id, repo(r.repository!));
  }
  for (const r of model.rows.period_stats)
    link('HAS_STATS', person(r.person_id!), uid('period_stats', r.person_id!, r.period_label!));
  return { nodes, rels: [...rels.values()] };
}
