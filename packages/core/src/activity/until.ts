/**
 * Nothing dated after the moment of the build is counted: a commit dated in the future (a wrong clock, a rewritten history, an
 * invented demonstration) would show activity that has not happened and could even offer a year that has not started.
 */
import type { PersonEvents } from './events.types';

export function eventsUntil(e: PersonEvents, now: Date): { events: PersonEvents; ignored: number } {
  const limit = now.getTime();
  // A date that cannot be read is left to whoever reads it, as before.
  const past = (d: string) => !(Date.parse(d) > limit);
  const only = <T>(list: T[], date: (x: T) => string) => list.filter((x) => past(date(x)));
  const commits = only(e.commits, (c) => c.date);
  const pulls = only(e.pulls, (p) => p.createdAt).map((p) => ({
    ...p,
    ...(p.mergedAt && !past(p.mergedAt) ? { mergedAt: null, state: 'open' as const } : {}),
    ...(p.closedAt && !past(p.closedAt) ? { closedAt: null, state: 'open' as const } : {}),
    ...(p.firstReviewAt && !past(p.firstReviewAt) ? { firstReviewAt: null } : {}),
  }));
  const reviews = only(e.reviews, (r) => r.date);
  const issues = only(e.issues, (i) => i.createdAt).map((i) =>
    i.closedAt && !past(i.closedAt) ? { ...i, closedAt: null } : i,
  );
  const pipelines = only(e.pipelines, (p) => p.date);
  const ignored =
    e.commits.length -
    commits.length +
    e.pulls.length -
    pulls.length +
    e.reviews.length -
    reviews.length +
    e.issues.length -
    issues.length +
    e.pipelines.length -
    pipelines.length;
  return { events: { ...e, commits, pulls, reviews, issues, pipelines }, ignored };
}
