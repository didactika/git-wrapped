import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { maskEmails, type PersonEvents } from '@git-wrapped/core';
import type { Notice } from '@git-wrapped/collect/node';
import type { Dataset, Log } from './pipeline.types';

/** The summary of what could not be read, grouped by source, data and reason. */
export function noticeSummary(notices: readonly Notice[]): string[] {
  const groups = new Map<string, Set<string>>();
  for (const n of notices) {
    const k = `${n.source} · ${n.step}: ${n.reason}`;
    const repos = groups.get(k) ?? new Set<string>();
    if (n.repo) repos.add(n.repo);
    groups.set(k, repos);
  }
  return [...groups]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, repos]) => {
      const list = [...repos].sort();
      return list.length ? `${k} (${list.length}: ${list.slice(0, 10).join(', ')}${list.length > 10 ? '…' : ''})` : k;
    });
}

/** What an administrator must know about a collection: authors without an account and missing data. */
export function reportDataset(d: Dataset, log: Log): void {
  if (d.unmatched.length)
    log(
      `warning: authors without a matching account: ${d.unmatched.length}, for example ${maskEmails(d.unmatched.slice(0, 3).join(', '))}`,
    );
  const lines = noticeSummary(d.notices ?? []);
  if (lines.length)
    log(
      `warning: not everything could be read (${lines.length}):\n${lines.map((l) => `  - ${maskEmails(l)}`).join('\n')}`,
    );
}

/** The accounts that get no Wrapped because they look like automations. */
export function reportBots(bots: readonly string[], log: Log): void {
  if (bots.length)
    log(
      `accounts treated as bots, without a Wrapped (if one is a person, add it in “people”): ${maskEmails([...bots].sort().join(', '))}`,
    );
}

export function saveDataset(path: string, d: Dataset): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(
    path,
    JSON.stringify({ events: [...d.events], names: [...d.names], unmatched: d.unmatched, notices: d.notices ?? [] }),
  );
}
export function loadDataset(path: string): Dataset {
  const j = JSON.parse(readFileSync(path, 'utf8')) as {
    events: [string, PersonEvents][];
    names: [string, string][];
    unmatched: string[];
    notices?: Notice[];
  };
  return { events: new Map(j.events), names: new Map(j.names), unmatched: j.unmatched ?? [], notices: j.notices ?? [] };
}
