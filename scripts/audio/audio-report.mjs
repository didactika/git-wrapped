#!/usr/bin/env node
// Report of the soundtrack: draws every piece (and the whole story) with an OfflineAudioContext in Chromium, measures the level
// (peak, RMS, DC offset, clipping, sustained high tones) and the spectrum of each, and checks that they differ from each other.
// Not part of continuous integration (it needs a browser); it runs in Docker with the Playwright image:
//
//   docker run --rm -v "<repo>:/w" -v wrapped-nm-audio:/w/node_modules -v wrapped-pw:/pw -w /w \
//     mcr.microsoft.com/playwright:v1.49.0-noble node scripts/audio/audio-report.mjs [--out folder] [--seconds 14]
//
// With --design <id|all> it measures, instead, every screen as the score of a design plays it (short clips, several pages at
// once), and prints a compact table and the level trims to put in each music.ts.
//
// Exits with code 1 if a piece goes over the limits (peak > -3 dBFS, clipping, DC offset, level out of range).
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const out = resolve(arg('out', 'audio-report'));
const design = arg('design', '');
const seconds = Number(arg('seconds', design ? 7 : 12));
const root = resolve(new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const require = createRequire(import.meta.url);
const designs = join(root, 'packages/web/src/story/designs');
const scored = readdirSync(designs)
  .filter((d) => existsSync(join(designs, d, 'music.ts')))
  .sort();

const { build } = await import(require.resolve('esbuild', { paths: [root] }));
const bundle = await build({
  stdin: {
    contents:
      `export { renderSession } from './offline'; export { CUES, SLIDE_ORDER, cueFor, profileOf, MOTIFS } from './cues'; export { planFor } from './choreo';` +
      scored.map((d, i) => ` import s${i} from '../story/designs/${d}/music';`).join('') +
      ` export const SCORES = { ${scored.map((d, i) => `'${d}': s${i}`).join(', ')} };`,
    resolveDir: join(root, 'packages/web/src/audio'),
    loader: 'ts',
  },
  bundle: true,
  format: 'iife',
  globalName: 'Lab',
  write: false,
  target: 'es2022',
});
const code = bundle.outputFiles[0].text;

const { chromium } = require(require.resolve('playwright', { paths: ['/pw', root] }));
const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
/** A page with the engine and the measures in it. */
async function lab() {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><title>lab</title>');
  await page.addScriptTag({ content: code });
  await page.evaluate(MEASURES);
  return page;
}

/** Everything that is measured runs in the page, next to the audio; only numbers come back. */
const MEASURES = `(() => {
  const BANDS = [[20, 60], [60, 120], [120, 250], [250, 500], [500, 1000], [1000, 2000], [2000, 4000], [4000, 8000], [8000, 20000]];
  const db = (x) => 20 * Math.log10(Math.max(1e-9, x));
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = i + k + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
    }
  }
  /** Average power spectrum of a mono signal from t0 on. */
  function spectrum(x, sr, t0) {
    const N = 8192, hop = 4096, avg = new Float64Array(N / 2); let frames = 0; const win = new Float64Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
    for (let s = Math.floor(t0 * sr); s + N <= x.length; s += hop) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = x[s + i] * win[i]; fft(re, im); for (let k = 0; k < N / 2; k++) avg[k] += re[k] * re[k] + im[k] * im[k]; frames++; }
    for (let k = 0; k < avg.length; k++) avg[k] /= Math.max(1, frames);
    return { avg, N };
  }
  function measure(L, R, sr, t0) {
    let peak = 0, sum = 0, sq = 0, clipped = 0, n = 0, maxHigh = 0; const mono = new Float32Array(L.length);
    for (let i = 0; i < L.length; i++) { const a = L[i], b = R[i]; mono[i] = (a + b) / 2; peak = Math.max(peak, Math.abs(a), Math.abs(b)); if (Math.abs(a) >= 0.999 || Math.abs(b) >= 0.999) clipped++; if (i >= t0 * sr) { sum += (a + b) / 2; sq += (a * a + b * b) / 2; n++; } }
    const rms = Math.sqrt(sq / Math.max(1, n)), dc = sum / Math.max(1, n);
    // loudness per second after the opening
    const per = []; for (let s = Math.ceil(t0); (s + 1) * sr <= L.length; s++) { let q = 0; for (let i = s * sr; i < (s + 1) * sr; i++) q += (L[i] * L[i] + R[i] * R[i]) / 2; per.push(db(Math.sqrt(q / sr))); }
    const sp = spectrum(mono, sr, t0); const hz = (k) => k * sr / sp.N; const e = BANDS.map(() => 0); let tot = 0, cen = 0, tonalHigh = 0, medHigh = 0;
    const hi = []; for (let k = 1; k < sp.avg.length; k++) { const f = hz(k); tot += sp.avg[k]; cen += f * sp.avg[k]; BANDS.forEach((b, i) => { if (f >= b[0] && f < b[1]) e[i] += sp.avg[k]; }); if (f > 5000 && f < 16000) { hi.push(sp.avg[k]); maxHigh = Math.max(maxHigh, sp.avg[k]); } }
    // Sustained shrill tones: the strongest line above 5 kHz against the median level of that region.
    hi.sort((a, b) => a - b); medHigh = hi[Math.floor(hi.length / 2)] || 1e-18; tonalHigh = 10 * Math.log10(Math.max(1e-18, maxHigh / tot)); void medHigh;
    return { peakDb: db(peak), rmsDb: db(rms), dc, clipped, crestDb: db(peak) - db(rms), bands: e.map((v) => 10 * Math.log10(Math.max(1e-18, v / tot))), centroid: cen / tot, above5k: 10 * Math.log10(Math.max(1e-18, e[7] > 0 ? (e.slice(7).reduce((a, b) => a + b, 0)) / tot : 1e-18)), shrillDb: tonalHigh, loudMin: Math.min(...per), loudMax: Math.max(...per), loudPer: per };
  }
  const shapeOf = (id) => ({ odoCols: ['commits'].includes(id) ? 3 : 0, counts: ['lines', 'pipes', 'streak', 'reviews'].includes(id) ? 1 : 0, big: true, items: { streak: 21, words: 7, repos: 5, pipes: 30, net: 6, badges: 6 }[id] || 0 });
  const PROFILE = { archetype: 'cartographer', modifier: null, commits: 640, streak: 12, nightPct: 18, dawnPct: 6, pipelinePct: 93, reviews: 120, accounts: 5400, languages: ['TypeScript', 'Python', 'Go', 'Rust', 'PHP'] };
  window.analyseAll = async (seconds, score, from) => {
    const res = {};
    const profile = score ? { ...PROFILE, score: Lab.SCORES[score] } : PROFILE;
    for (const id of Lab.SLIDE_ORDER) {
      const steps = [{ at: 0, slide: id }, ...Lab.planFor(id, shapeOf(id)).map((p) => ({ at: 0.5 + p.after, hit: p.name, o: p.o }))];
      const r = await Lab.renderSession(steps, seconds, profile);
      const m = measure(r.left, r.right, r.sampleRate, from ?? 2.5); const cue = Lab.cueFor(id, profile);
      const notes = r.events.filter((e) => e.k === 'note').length, drums = r.events.filter((e) => e.k === 'drum').length;
      res[id] = { ...m, trim: cue.trim, bpm: cue.bpm, meter: cue.meter, mode: cue.mode, root: cue.root, onsets: (notes + drums) / seconds, events: r.events.length, hits: steps.length - 1 };
    }
    return res;
  };
  window.analyseStory = async (per) => {
    const steps = Lab.SLIDE_ORDER.flatMap((id, i) => [{ at: i * per, slide: id }, ...Lab.planFor(id, shapeOf(id)).map((p) => ({ at: i * per + 0.5 + p.after, hit: p.name, o: p.o }))]);
    const r = await Lab.renderSession(steps, per * Lab.SLIDE_ORDER.length, PROFILE);
    const m = measure(r.left, r.right, r.sampleRate, 2);
    // Loudness around each change of screen: the second before against the second after.
    const sr = r.sampleRate, jumps = [];
    const rmsAt = (a, b) => { let q = 0, n = 0; for (let i = Math.floor(a * sr); i < Math.floor(b * sr) && i < r.left.length; i++) { q += (r.left[i] * r.left[i] + r.right[i] * r.right[i]) / 2; n++; } return db(Math.sqrt(q / Math.max(1, n))); };
    for (let i = 1; i < Lab.SLIDE_ORDER.length; i++) { const t = i * per; jumps.push(+(rmsAt(t + 1.5, t + 3) - rmsAt(t - 2, t - 0.5)).toFixed(1)); }
    return { ...m, jumps, seconds: per * Lab.SLIDE_ORDER.length };
  };
  window.analyseArchetypes = async (ids) => {
    const res = {};
    for (const a of ids) { const r = await Lab.renderSession([{ at: 0, slide: 'archetype' }], 12, { archetype: a, modifier: null, commits: 500 }); const m = measure(r.left, r.right, r.sampleRate, 2.5); const c = Lab.cueFor('archetype', { archetype: a }); res[a] = { peakDb: m.peakDb, rmsDb: m.rmsDb, centroid: m.centroid, bpm: c.bpm, mode: c.mode, root: c.root, lead: c.lead.voice }; }
    return res;
  };
  return true;
})()`;

const TARGET = -22;
const LIMITS = { peakDb: -3, rmsMin: TARGET - 3, rmsMax: TARGET + 3, dc: 0.001, shrillMax: -38 };
const problems = [];
const check = (id, m) => {
  if (m.peakDb > LIMITS.peakDb) problems.push(`${id}: peak ${m.peakDb.toFixed(1)} dBFS (maximum ${LIMITS.peakDb})`);
  if (m.clipped > 0) problems.push(`${id}: ${m.clipped} clipped samples`);
  if (Math.abs(m.dc) > LIMITS.dc) problems.push(`${id}: DC offset ${m.dc.toExponential(1)}`);
  if (m.rmsDb < LIMITS.rmsMin || m.rmsDb > LIMITS.rmsMax)
    problems.push(`${id}: RMS ${m.rmsDb.toFixed(1)} dBFS outside ${LIMITS.rmsMin}…${LIMITS.rmsMax}`);
  if (m.shrillDb !== undefined && m.shrillDb > LIMITS.shrillMax)
    problems.push(`${id}: high line of ${m.shrillDb.toFixed(1)} dB against the total (maximum ${LIMITS.shrillMax})`);
};
const suggest = (m) =>
  Object.fromEntries(
    Object.entries(m).map(([id, v]) => [
      id,
      Math.max(-15, Math.min(15, Math.round((v.trim + TARGET - v.rmsDb) * 2) / 2)),
    ]),
  );

if (design) {
  const todo = design === 'all' ? [...scored] : [design];
  const results = {};
  const worker = async () => {
    const page = await lab();
    for (let d = todo.shift(); d; d = todo.shift())
      results[d] = await page.evaluate(([s, id]) => window.analyseAll(s, id, 2), [seconds, d]);
    await page.close();
  };
  await Promise.all(Array.from({ length: Math.min(Number(arg('pages', 4)), todo.length) }, worker));
  await browser.close();
  const n = (v) => v.toFixed(1);
  const span = (l) => `${n(Math.min(...l))} to ${n(Math.max(...l))}`;
  let table =
    '| Design | RMS dBFS | Peak dBFS (max) | High line dB (max) | Centroid Hz | BPM | Failures |\n|---|---|---|---|---|---|---|\n';
  for (const d of Object.keys(results).sort()) {
    const m = Object.entries(results[d]);
    const before = problems.length;
    for (const [id, v] of m) check(`${d} ${id}`, v);
    const all = m.map(([, v]) => v);
    table += `| ${d} | ${span(all.map((v) => v.rmsDb))} | ${n(Math.max(...all.map((v) => v.peakDb)))} | ${n(Math.max(...all.map((v) => v.shrillDb)))} | ${Math.round(Math.min(...all.map((v) => v.centroid)))} to ${Math.round(Math.max(...all.map((v) => v.centroid)))} | ${Math.min(...all.map((v) => v.bpm))} to ${Math.max(...all.map((v) => v.bpm))} | ${problems.length - before} |\n`;
  }
  const trims = Object.fromEntries(Object.entries(results).map(([d, m]) => [d, suggest(m)]));
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'designs.json'), JSON.stringify({ results, trims, problems }, null, 1));
  console.log(table);
  console.log(problems.join('\n') || 'No problems.');
  console.log(`Level trims (dB): ${join(out, 'designs.json')}, key "trims".`);
  process.exit(problems.length ? 1 : 0);
}

const page = await lab();
const cues = await page.evaluate((s) => window.analyseAll(s), seconds);
const quick = process.argv.includes('--quick');
const story = await page.evaluate((p) => window.analyseStory(p), quick ? 2 : 6.5);
const archetypes = await page.evaluate(
  (l) => window.analyseArchetypes(l),
  quick
    ? []
    : [
        'scalpel',
        'cartographer',
        'cathedral',
        'gardener',
        'lighthouse',
        'firefighter',
        'alchemist',
        'clockmaker',
        'storm',
        'bridge',
      ],
);
const meta = await page.evaluate(() => ({
  cues: Object.fromEntries(
    Lab.SLIDE_ORDER.map((id) => {
      const c = Lab.CUES[id];
      const v = new Set();
      for (const l of [c.kick, c.snare, c.clap, c.hat, c.ohat, c.shaker, c.perc, c.bass, c.arp])
        if (l) for (const x of [l.voice ?? []].flat()) v.add(x);
      if (c.lead) v.add(c.lead.voice);
      if (c.pad) v.add('pad:' + c.pad.voice);
      if (c.tex) v.add('tex:' + c.tex.kind);
      const dr = ['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'perc'].filter((k) => c[k]);
      return [
        id,
        {
          trim: c.trim,
          instruments: [...v],
          drums: dr,
          sections: (c.sections ?? []).length,
          entry: c.entry,
          impact: c.kit.impact,
        },
      ];
    }),
  ),
}));
await browser.close();

// ───── verdict ─────
for (const [id, m] of Object.entries(cues)) check(id, m);
check('whole story', story);

// Distinctness: every pair of pieces must differ in tempo, mode or rhythm, and in the shape of its spectrum.
const ids = Object.keys(cues);
const vec = (m) => [
  ...m.bands.map((b) => b / 6),
  Math.log2(m.centroid) * 1.5,
  Math.log2(Math.max(0.5, m.onsets)) * 1.5,
  m.bpm / 25,
];
let nearest = { d: Infinity, a: '', b: '' };
const dist = (a, b) => Math.sqrt(vec(cues[a]).reduce((s, v, i) => s + (v - vec(cues[b])[i]) ** 2, 0));
const near = {};
for (const a of ids) {
  let best = { d: Infinity, b: '' };
  for (const b of ids)
    if (a !== b) {
      const d = dist(a, b);
      if (d < best.d) best = { d, b };
      if (a < b && d < nearest.d) nearest = { d, a, b };
    }
  near[a] = best;
}
if (nearest.d < 0.8) problems.push(`too alike: ${nearest.a} and ${nearest.b} (distance ${nearest.d.toFixed(2)})`);

// ───── report ─────
const f = (v, d = 1) => (typeof v === 'number' ? v.toFixed(d) : v);
const BN = ['<60', '60-120', '120-250', '250-500', '0.5-1k', '1-2k', '2-4k', '4-8k', '>8k'];
let md = `# Soundtrack report\n\nOffline render (OfflineAudioContext, 44.1 kHz, ${seconds} s per piece, measured from 2.5 s) with the same conductor and instruments that play live.\n\n`;
md += `## Pieces\n\n| Screen | BPM | Meter | Mode | Instruments | Peak dBFS | RMS dBFS | Centroid Hz | Events/s | Nearest piece (dist.) |\n|---|---|---|---|---|---|---|---|---|---|\n`;
for (const id of ids) {
  const m = cues[id];
  const inst = meta.cues[id].instruments.join(', ');
  md += `| ${id} | ${m.bpm} | ${m.meter} | ${m.mode} | ${inst} | ${f(m.peakDb)} | ${f(m.rmsDb)} | ${f(m.centroid, 0)} | ${f(m.onsets)} | ${near[id].b} (${f(near[id].d, 2)}) |\n`;
}
md += `\n## Energy by band (dB against the total)\n\n| Screen | ${BN.join(' | ')} | >5 kHz | High line |\n|---|${BN.map(() => '---').join('|')}|---|---|\n`;
for (const id of ids) {
  const m = cues[id];
  md += `| ${id} | ${m.bands.map((b) => f(b, 0)).join(' | ')} | ${f(m.above5k, 0)} | ${f(m.shrillDb, 0)} dB |\n`;
}
md += `\n## Whole story (23 screens of 6.5 s)\n\nPeak ${f(story.peakDb)} dBFS, RMS ${f(story.rmsDb)} dBFS, crest ${f(story.crestDb)} dB, DC ${story.dc.toExponential(1)}, clipped ${story.clipped}; per second ${f(story.loudMin)} to ${f(story.loudMax)} dBFS.\n\nLevel step at each change of screen (dB, 1.5-3 s after minus 2-0.5 s before):  ${story.jumps.join(', ')}\n`;
md += `\n## Archetype themes (same screen)\n\n| Archetype | BPM | Mode | Root (MIDI) | Instrument | RMS dBFS | Centroid Hz |\n|---|---|---|---|---|---|---|\n`;
for (const [a, m] of Object.entries(archetypes))
  md += `| ${a} | ${m.bpm} | ${m.mode} | ${m.root} | ${m.lead} | ${f(m.rmsDb)} | ${f(m.centroid, 0)} |\n`;
md += `\n## Verdict\n\n${problems.length ? problems.map((p) => `- ${p}`).join('\n') : 'No problems: no peak above -3 dBFS, no clipping or DC offset, even levels and pieces that differ from each other.'}\n`;
const sugg = Object.fromEntries(
  ids.map((id) => [
    id,
    Math.max(-15, Math.min(15, Math.round((meta.cues[id].trim + TARGET - cues[id].rmsDb) * 2) / 2)),
  ]),
);
md += `\n## Suggested level adjustment (TRIM_DB in cues.ts, dB)\n\n${JSON.stringify(sugg)}\n`;
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'report.md'), md);
writeFileSync(join(out, 'report.json'), JSON.stringify({ cues, story, archetypes, meta, problems }, null, 1));
console.log(md);
process.exit(problems.length ? 1 : 0);
