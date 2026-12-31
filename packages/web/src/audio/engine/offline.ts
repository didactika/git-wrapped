import { cueFor, type MusicProfile } from '../cues';
import { Conductor, LOOKAHEAD, type Ev, type HitOptions } from './conductor';
import { MASTER_LEVEL, Rig } from '../synth/rig';

/** One thing that happens in a rendered session: the story moves to a screen, or something on it makes a hit. */
export type Step = { at: number; slide: string } | { at: number; hit: string; o?: HitOptions };

/**
 * Plays a session of the story into an offline audio context and returns the sound, the way it would be heard.
 * It is the same conductor and the same instruments as the live ones; only the clock is a loop. Used by the level and spectrum report.
 */
export async function renderSession(
  steps: Step[],
  seconds: number,
  profile: MusicProfile = {},
  sampleRate = 44100,
): Promise<{ left: Float32Array; right: Float32Array; events: Ev[]; sampleRate: number }> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const rig = new Rig(ctx);
  const cond = new Conductor();
  const events: Ev[] = [];
  rig.fade(MASTER_LEVEL, 0, 1.2);
  const todo = [...steps].sort((a, b) => a.at - b.at);
  for (let now = 0; now < seconds; now += 0.03) {
    while (todo.length && (todo[0] as Step).at <= now) {
      const s = todo.shift() as Step;
      if ('slide' in s) cond.setCue(cueFor(s.slide, profile), now);
      else cond.hit(s.hit, now, { ...s.o, at: s.o?.at ?? now });
    }
    for (const e of cond.plan(now + LOOKAHEAD)) {
      events.push(e);
      rig.play(e);
    }
  }
  const buf = await ctx.startRendering();
  return { left: buf.getChannelData(0), right: buf.getChannelData(1), events, sampleRate };
}
