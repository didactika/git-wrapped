// The demonstration data with much of it missing, or with far more of it than usual.
const BADGE_IDS = [
  'palindrome',
  'sunday',
  'newyear',
  'zero-to-hundred',
  'novel',
  'no-wip',
  'tidy',
  'one-line',
  'green-guardian',
  'clean-pen',
  'lightning-review',
  'fire-streak',
  'thousand-nights',
  'twelve-months',
  'santa',
];
/** The demonstration data with much of it missing, or with far more of it than usual. */
export function change(data: any, set: string): void {
  const s = data.stats;
  if (set === 'sparse') {
    for (const k of ['collab.network', 'code.repos', 'text.words', 'code.languages']) if (s[k]) s[k] = s[k].slice(0, 1);
    data.profile.badges = data.profile.badges.slice(0, 1);
    data.profile.locked = [];
    data.profile.modifier = null;
    s['volume.commits'] = 1;
    data.slides = data.slides.filter((i: string) => !['reviews', 'pipes', 'growth'].includes(i));
    s['code.languagesEstimated'] = false;
    s['collab.avgFirstReviewHours'] = null;
    s['delivery.fixed'] = 0;
  }
  if (set === 'stress') {
    const badge = (i: number) => ({ id: BADGE_IDS[i % BADGE_IDS.length], icon: 'star', rarity: 0 });
    data.profile.badges = Array.from({ length: 20 }, (_, i: number) => badge(i));
    data.profile.locked = Array.from({ length: 20 }, (_, i: number) => badge(i + 20));
    s['volume.commits'] = 12888;
    s['volume.additions'] = 98765432;
    s['volume.deletions'] = 45678901;
    s['code.repos'] = (s['code.repos'] ?? []).map((_repo: unknown, i: number) => ({
      name: `platform-integration-service-${i}`,
      commits: 4888 - i * 700,
    }));
    s['collab.network'] = (s['collab.network'] ?? []).map((_person: unknown, i: number) => ({
      login: `maximiliana-alexandra-${i}`,
      count: 900 - i,
    }));
  }
}
