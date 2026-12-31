import { dayOf } from '../activity/period';
import type { PipelineEvent } from '../activity/events.types';
import type { Stats, DeliveryMonth, DeliveryRepo } from './stats.types';

/** Detail of continuous delivery from the pipelines of the period (each with repository, date and state). */
export function deliveryDetail(
  pipes: readonly PipelineEvent[],
  tz = 'UTC',
): Pick<Stats, 'delivery.monthly' | 'delivery.repos' | 'delivery.recovery' | 'delivery.avgDurationSec'> {
  if (!pipes.length)
    return {
      'delivery.monthly': null,
      'delivery.repos': null,
      'delivery.recovery': null,
      'delivery.avgDurationSec': null,
    };
  const months = new Map<string, DeliveryMonth>();
  const repos = new Map<string, DeliveryRepo>();
  for (const p of pipes) {
    const k = monthKey(dayOf(p.date, tz));
    const m = months.get(k) ?? { month: k, ok: 0, failed: 0 };
    months.set(k, m);
    const r = repos.get(p.repo) ?? { name: p.repo, runs: 0, failed: 0 };
    repos.set(p.repo, r);
    r.runs++;
    if (p.status === 'success') m.ok++;
    else if (p.status === 'failed') {
      m.failed++;
      r.failed++;
    }
  }
  // Time back to green: from the first failure of a run to the next green, repository by repository.
  const hours: number[] = [];
  const byRepo = new Map<string, PipelineEvent[]>();
  for (const p of pipes) {
    const l = byRepo.get(p.repo) ?? [];
    l.push(p);
    byRepo.set(p.repo, l);
  }
  for (const list of byRepo.values()) {
    let since: number | null = null;
    for (const p of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
      if (p.status === 'failed') {
        since ??= Date.parse(p.date);
      } else if (p.status === 'success' && since !== null) {
        hours.push((Date.parse(p.date) - since) / 3600000);
        since = null;
      }
    }
  }
  hours.sort((a, b) => a - b);
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const mid = hours.length
    ? hours.length % 2
      ? (hours[(hours.length - 1) / 2] as number)
      : ((hours[hours.length / 2 - 1] as number) + (hours[hours.length / 2] as number)) / 2
    : 0;
  const timed = pipes.filter((p) => typeof p.durationSec === 'number' && p.durationSec > 0);
  return {
    'delivery.monthly': [...months.values()].sort((a, b) => a.month.localeCompare(b.month)),
    'delivery.repos': [...repos.values()]
      .filter((r) => r.failed > 0)
      .sort((a, b) => b.failed - a.failed || b.runs - a.runs || a.name.localeCompare(b.name))
      .slice(0, 6),
    'delivery.recovery': hours.length
      ? {
          count: hours.length,
          avgHours: r1(hours.reduce((t, v) => t + v, 0) / hours.length),
          medianHours: r1(mid),
          fastestHours: r1(hours[0] as number),
          slowestHours: r1(hours[hours.length - 1] as number),
        }
      : null,
    'delivery.avgDurationSec': timed.length
      ? Math.round(timed.reduce((t, p) => t + (p.durationSec as number), 0) / timed.length)
      : null,
  };
}
export const monthKey = (d: string) => d.slice(0, 7);
