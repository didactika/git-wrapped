import type { MusicProfile } from './cues.types';

/** Reads the music profile from a bundle's stats and profile (kept structural, so it needs no other module). */
export function profileOf(b: {
  profile: { archetype?: { id: string } | null; modifier?: string | null };
  stats: Record<string, any>;
}): MusicProfile {
  const s = b.stats;
  return {
    archetype: b.profile.archetype?.id ?? null,
    modifier: b.profile.modifier ?? null,
    commits: s['volume.commits'],
    streak: s['streak.longest'],
    nightPct: s['rhythm.nightPct'],
    dawnPct: s['rhythm.dawnPct'],
    pipelinePct: s['delivery.successPct'] ?? null,
    reviews: (s['collab.reviewsGiven'] ?? 0) + (s['collab.reviewsReceived'] ?? 0),
    ext: s.ext,
    languages: Array.isArray(s['code.languages'])
      ? s['code.languages'].map((l: { name: string }) => l.name).filter((n: unknown) => typeof n === 'string')
      : [],
  };
}
