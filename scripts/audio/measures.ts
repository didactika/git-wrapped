import type { ArchetypeMeasure, Measure, PieceMeasure, StoryMeasure } from './measures.types.ts';

/**
 * Everything that is measured runs in the page, next to the audio; only numbers come back. Playwright serialises this function,
 * so it uses nothing from outside itself.
 */
export function installMeasures(): boolean {
  const BANDS: [number, number][] = [
    [20, 60],
    [60, 120],
    [120, 250],
    [250, 500],
    [500, 1000],
    [1000, 2000],
    [2000, 4000],
    [4000, 8000],
    [8000, 20000],
  ];
  const db = (x: number): number => 20 * Math.log10(Math.max(1e-9, x));

  function fft(re: Float64Array, im: Float64Array): void {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        [re[i], re[j]] = [re[j]!, re[i]!];
        [im[i], im[j]] = [im[j]!, im[i]!];
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const angle = (-2 * Math.PI) / len;
      const wr = Math.cos(angle);
      const wi = Math.sin(angle);
      for (let i = 0; i < n; i += len) {
        let cr = 1;
        let ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const a = i + k;
          const b = i + k + len / 2;
          const tr = re[b]! * cr - im[b]! * ci;
          const ti = re[b]! * ci + im[b]! * cr;
          re[b] = re[a]! - tr;
          im[b] = im[a]! - ti;
          re[a] = re[a]! + tr;
          im[a] = im[a]! + ti;
          const t = cr * wr - ci * wi;
          ci = cr * wi + ci * wr;
          cr = t;
        }
      }
    }
  }

  /** Average power spectrum of a mono signal from t0 on. */
  function spectrum(x: Float32Array, sr: number, t0: number): { avg: Float64Array; N: number } {
    const N = 8192;
    const hop = 4096;
    const avg = new Float64Array(N / 2);
    let frames = 0;
    const win = new Float64Array(N);
    for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
    for (let s = Math.floor(t0 * sr); s + N <= x.length; s += hop) {
      const re = new Float64Array(N);
      const im = new Float64Array(N);
      for (let i = 0; i < N; i++) re[i] = x[s + i]! * win[i]!;
      fft(re, im);
      for (let k = 0; k < N / 2; k++) avg[k] = avg[k]! + re[k]! * re[k]! + im[k]! * im[k]!;
      frames++;
    }
    for (let k = 0; k < avg.length; k++) avg[k] = avg[k]! / Math.max(1, frames);
    return { avg, N };
  }

  function measure(L: Float32Array, R: Float32Array, sr: number, t0: number): Measure {
    let peak = 0;
    let sum = 0;
    let sq = 0;
    let clipped = 0;
    let n = 0;
    let maxHigh = 0;
    const mono = new Float32Array(L.length);
    for (let i = 0; i < L.length; i++) {
      const a = L[i]!;
      const b = R[i]!;
      mono[i] = (a + b) / 2;
      peak = Math.max(peak, Math.abs(a), Math.abs(b));
      if (Math.abs(a) >= 0.999 || Math.abs(b) >= 0.999) clipped++;
      if (i >= t0 * sr) {
        sum += (a + b) / 2;
        sq += (a * a + b * b) / 2;
        n++;
      }
    }
    const rms = Math.sqrt(sq / Math.max(1, n));
    const dc = sum / Math.max(1, n);
    // loudness per second after the opening
    const per: number[] = [];
    for (let s = Math.ceil(t0); (s + 1) * sr <= L.length; s++) {
      let q = 0;
      for (let i = s * sr; i < (s + 1) * sr; i++) q += (L[i]! * L[i]! + R[i]! * R[i]!) / 2;
      per.push(db(Math.sqrt(q / sr)));
    }
    const sp = spectrum(mono, sr, t0);
    const hz = (k: number): number => (k * sr) / sp.N;
    const energy = BANDS.map(() => 0);
    let total = 0;
    let centroid = 0;
    for (let k = 1; k < sp.avg.length; k++) {
      const f = hz(k);
      const power = sp.avg[k]!;
      total += power;
      centroid += f * power;
      BANDS.forEach((band, i) => {
        if (f >= band[0] && f < band[1]) energy[i] = energy[i]! + power;
      });
      if (f > 5000 && f < 16000) maxHigh = Math.max(maxHigh, power);
    }
    // Sustained shrill tones: the strongest line above 5 kHz against the whole.
    const shrill = 10 * Math.log10(Math.max(1e-18, maxHigh / total));
    const above = energy[7]! > 0 ? energy.slice(7).reduce((a, b) => a + b, 0) / total : 1e-18;
    return {
      peakDb: db(peak),
      rmsDb: db(rms),
      dc,
      clipped,
      crestDb: db(peak) - db(rms),
      bands: energy.map((v) => 10 * Math.log10(Math.max(1e-18, v / total))),
      centroid: centroid / total,
      above5k: 10 * Math.log10(Math.max(1e-18, above)),
      shrillDb: shrill,
      loudMin: Math.min(...per),
      loudMax: Math.max(...per),
      loudPer: per,
    };
  }

  const shapeOf = (id: string): object => ({
    odoCols: ['commits'].includes(id) ? 3 : 0,
    counts: ['lines', 'pipes', 'streak', 'reviews'].includes(id) ? 1 : 0,
    big: true,
    items: ({ streak: 21, words: 7, repos: 5, pipes: 30, net: 6, badges: 6 } as Record<string, number>)[id] || 0,
  });
  const PROFILE = {
    archetype: 'cartographer',
    modifier: null,
    commits: 640,
    streak: 12,
    nightPct: 18,
    dawnPct: 6,
    pipelinePct: 93,
    reviews: 120,
    accounts: 5400,
    languages: ['TypeScript', 'Python', 'Go', 'Rust', 'PHP'],
  };

  window.analyseAll = async (seconds, score, from) => {
    const res: Record<string, PieceMeasure> = {};
    const profile = score ? { ...PROFILE, score: Lab.SCORES[score] } : PROFILE;
    for (const id of Lab.SLIDE_ORDER) {
      const steps = [
        { at: 0, slide: id },
        ...Lab.planFor(id, shapeOf(id)).map((p) => ({ at: 0.5 + p.after, hit: p.name, o: p.o })),
      ];
      const r = await Lab.renderSession(steps, seconds, profile);
      const m = measure(r.left, r.right, r.sampleRate, from ?? 2.5);
      const cue = Lab.cueFor(id, profile);
      const notes = r.events.filter((e) => e.k === 'note').length;
      const drums = r.events.filter((e) => e.k === 'drum').length;
      res[id] = {
        ...m,
        trim: cue.trim,
        bpm: cue.bpm,
        meter: cue.meter,
        mode: cue.mode,
        root: cue.root,
        onsets: (notes + drums) / seconds,
        events: r.events.length,
        hits: steps.length - 1,
      };
    }
    return res;
  };

  window.analyseStory = async (per): Promise<StoryMeasure> => {
    const steps = Lab.SLIDE_ORDER.flatMap((id, i) => [
      { at: i * per, slide: id },
      ...Lab.planFor(id, shapeOf(id)).map((p) => ({ at: i * per + 0.5 + p.after, hit: p.name, o: p.o })),
    ]);
    const r = await Lab.renderSession(steps, per * Lab.SLIDE_ORDER.length, PROFILE);
    const m = measure(r.left, r.right, r.sampleRate, 2);
    // Loudness around each change of screen: the second before against the second after.
    const sr = r.sampleRate;
    const jumps: number[] = [];
    const rmsAt = (a: number, b: number): number => {
      let q = 0;
      let n = 0;
      for (let i = Math.floor(a * sr); i < Math.floor(b * sr) && i < r.left.length; i++) {
        q += (r.left[i]! * r.left[i]! + r.right[i]! * r.right[i]!) / 2;
        n++;
      }
      return db(Math.sqrt(q / Math.max(1, n)));
    };
    for (let i = 1; i < Lab.SLIDE_ORDER.length; i++) {
      const t = i * per;
      jumps.push(+(rmsAt(t + 1.5, t + 3) - rmsAt(t - 2, t - 0.5)).toFixed(1));
    }
    return { ...m, jumps, seconds: per * Lab.SLIDE_ORDER.length };
  };

  window.analyseArchetypes = async (ids) => {
    const res: Record<string, ArchetypeMeasure> = {};
    for (const a of ids) {
      const r = await Lab.renderSession([{ at: 0, slide: 'archetype' }], 12, {
        archetype: a,
        modifier: null,
        commits: 500,
      });
      const m = measure(r.left, r.right, r.sampleRate, 2.5);
      const c = Lab.cueFor('archetype', { archetype: a });
      res[a] = {
        peakDb: m.peakDb,
        rmsDb: m.rmsDb,
        centroid: m.centroid,
        bpm: c.bpm,
        mode: c.mode,
        root: c.root,
        lead: c.lead.voice,
      };
    }
    return res;
  };
  return true;
}
