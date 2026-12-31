#!/usr/bin/env node
// Report of the soundtrack: draws every piece (and the whole story) with an OfflineAudioContext in Chromium, measures the level
// (peak, RMS, DC offset, clipping, sustained high tones) and the spectrum of each, and checks that they differ from each other.
// Not part of continuous integration (it needs a browser); it runs in Docker with the Playwright image:
//
//   docker run --rm -v "<repo>:/w" -v wrapped-nm-audio:/w/node_modules -v wrapped-pw:/pw -w /w \
//     mcr.microsoft.com/playwright:v1.49.0-noble node --experimental-strip-types scripts/audio/audio-report.ts [--out folder] [--seconds 14]
//
// With --design <id|all> it measures, instead, every screen as the score of a design plays it (short clips, several pages at
// once), and prints a compact table and the level trims to put in each music.ts.
//
// Exits with code 1 if a piece goes over the limits (peak > -3 dBFS, clipping, DC offset, level out of range).
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { ROOT } from '../utils/paths.ts';
import { chromiumFromVolume } from '../utils/playwright.ts';
import { installMeasures } from './measures.ts';
import type { Measure, PieceMeasure } from './measures.types.ts';
import { join, resolve } from 'node:path';

const arg = (k: string, d: string | number): string | number => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const out = resolve(String(arg('out', 'audio-report')));
const design = String(arg('design', ''));
const seconds = Number(arg('seconds', design ? 7 : 12));
const designs = join(ROOT, 'packages/web/src/story/designs');
const scored = readdirSync(designs)
  .filter((d) => existsSync(join(designs, d, 'music.ts')))
  .sort();

const require = createRequire(import.meta.url);
const { build } = await import(require.resolve('esbuild', { paths: [ROOT] }));
const bundle = await build({
  stdin: {
    contents:
      `export { renderSession } from './engine/offline'; export { CUES, SLIDE_ORDER, cueFor, profileOf, MOTIFS } from './cues'; export { planFor } from './engine/choreo';` +
      scored.map((d, i) => ` import s${i} from '../story/designs/${d}/music';`).join('') +
      ` export const SCORES = { ${scored.map((d, i) => `'${d}': s${i}`).join(', ')} };`,
    resolveDir: join(ROOT, 'packages/web/src/audio'),
    loader: 'ts',
  },
  bundle: true,
  format: 'iife',
  globalName: 'Lab',
  write: false,
  target: 'es2022',
});
const code = bundle.outputFiles[0].text;

const chromium = chromiumFromVolume();
const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
/** A page with the engine and the measures in it. */
async function lab() {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><title>lab</title>');
  await page.addScriptTag({ content: code });
  await page.evaluate(installMeasures);
  return page;
}

const TARGET = -22;
const LIMITS = { peakDb: -3, rmsMin: TARGET - 3, rmsMax: TARGET + 3, dc: 0.001, shrillMax: -38 };
const problems: string[] = [];
const check = (id: string, m: Measure & { shrillDb?: number }) => {
  if (m.peakDb > LIMITS.peakDb) problems.push(`${id}: peak ${m.peakDb.toFixed(1)} dBFS (maximum ${LIMITS.peakDb})`);
  if (m.clipped > 0) problems.push(`${id}: ${m.clipped} clipped samples`);
  if (Math.abs(m.dc) > LIMITS.dc) problems.push(`${id}: DC offset ${m.dc.toExponential(1)}`);
  if (m.rmsDb < LIMITS.rmsMin || m.rmsDb > LIMITS.rmsMax)
    problems.push(`${id}: RMS ${m.rmsDb.toFixed(1)} dBFS outside ${LIMITS.rmsMin}…${LIMITS.rmsMax}`);
  if (m.shrillDb !== undefined && m.shrillDb > LIMITS.shrillMax)
    problems.push(`${id}: high line of ${m.shrillDb.toFixed(1)} dB against the total (maximum ${LIMITS.shrillMax})`);
};
const suggest = (m: Record<string, PieceMeasure>) =>
  Object.fromEntries(
    Object.entries(m).map(([id, v]) => [
      id,
      Math.max(-15, Math.min(15, Math.round((v.trim + TARGET - v.rmsDb) * 2) / 2)),
    ]),
  );

if (design) {
  const todo = design === 'all' ? [...scored] : [design];
  const results: Record<string, Record<string, PieceMeasure>> = {};
  const worker = async () => {
    const page = await lab();
    for (let d = todo.shift(); d; d = todo.shift())
      results[d] = await page.evaluate(([s, id]: [number, string]) => window.analyseAll(s, id, 2), [seconds, d] as [
        number,
        string,
      ]);
    await page.close();
  };
  await Promise.all(Array.from({ length: Math.min(Number(arg('pages', 4)), todo.length) }, worker));
  await browser.close();
  const n = (v: number) => v.toFixed(1);
  const span = (l: number[]) => `${n(Math.min(...l))} to ${n(Math.max(...l))}`;
  let table =
    '| Design | RMS dBFS | Peak dBFS (max) | High line dB (max) | Centroid Hz | BPM | Failures |\n|---|---|---|---|---|---|---|\n';
  for (const d of Object.keys(results).sort()) {
    const m = Object.entries(results[d]!);
    const before = problems.length;
    for (const [id, v] of m) check(`${d} ${id}`, v);
    const all = m.map(([, v]) => v);
    table +=
      `| ${d} | ${span(all.map((v) => v.rmsDb))} | ${n(Math.max(...all.map((v) => v.peakDb)))} | ${n(Math.max(...all.map((v) => v.shrillDb)))} | ` +
      `${Math.round(Math.min(...all.map((v) => v.centroid)))} to ${Math.round(Math.max(...all.map((v) => v.centroid)))} | ${Math.min(...all.map((v) => v.bpm))} to ${Math.max(...all.map((v) => v.bpm))} | ${problems.length - before} |\n`;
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
  (l: string[]) => window.analyseArchetypes(l),
  quick
    ? ([] as string[])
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
      const dr = ['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'perc'].filter((k) => c[k as keyof typeof c]);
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
const vec = (m: PieceMeasure) => [
  ...m.bands.map((b) => b / 6),
  Math.log2(m.centroid) * 1.5,
  Math.log2(Math.max(0.5, m.onsets)) * 1.5,
  m.bpm / 25,
];
let nearest = { d: Infinity, a: '', b: '' };
const dist = (a: string, b: string) =>
  Math.sqrt(vec(cues[a]!).reduce((s, v, i) => s + (v - vec(cues[b]!)[i]!) ** 2, 0));
const near: Record<string, { d: number; b: string }> = {};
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
const f = (v: number, d = 1) => (typeof v === 'number' ? v.toFixed(d) : v);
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
md +=
  `\n## Whole story (23 screens of 6.5 s)\n\nPeak ${f(story.peakDb)} dBFS, RMS ${f(story.rmsDb)} dBFS, crest ${f(story.crestDb)} dB, DC ${story.dc.toExponential(1)}, clipped ${story.clipped}; ` +
  `per second ${f(story.loudMin)} to ${f(story.loudMax)} dBFS.\n\nLevel step at each change of screen (dB, 1.5-3 s after minus 2-0.5 s before):  ` +
  `${story.jumps.join(', ')}\n`;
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
md += `\n## Suggested level adjustment (TRIM_DB in audio/cues/table/index.ts, dB)\n\n${JSON.stringify(sugg)}\n`;
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'report.md'), md);
writeFileSync(join(out, 'report.json'), JSON.stringify({ cues, story, archetypes, meta, problems }, null, 1));
console.log(md);
process.exit(problems.length ? 1 : 0);
