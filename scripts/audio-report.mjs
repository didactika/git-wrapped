#!/usr/bin/env node
// Informe de la banda sonora: dibuja cada pieza (y la historia entera) con un OfflineAudioContext en Chromium, mide el nivel
// (pico, RMS, corriente continua, recorte, agudos sostenidos) y el espectro de cada una, y comprueba que son distintas entre sí.
// No entra en la integración continua (necesita un navegador); se ejecuta en Docker con la imagen de Playwright:
//
//   docker run --rm -v "<repo>:/w" -v wrapped-nm-audio:/w/node_modules -v wrapped-pw:/pw -w /w \
//     mcr.microsoft.com/playwright:v1.49.0-noble node scripts/audio-report.mjs [--out carpeta] [--seconds 14]
//
// Sale con código 1 si alguna pieza supera los límites (pico > -3 dBFS, recorte, corriente continua, nivel fuera de rango).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const out = resolve(arg('out', 'audio-report'));
const seconds = Number(arg('seconds', 12));
const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const require = createRequire(import.meta.url);

const { build } = await import(require.resolve('esbuild', { paths: [root] }));
const bundle = await build({
  stdin: {
    contents: `export { renderSession } from './offline'; export { CUES, SLIDE_ORDER, cueFor, profileOf, MOTIFS } from './cues'; export { planFor } from './choreo';`,
    resolveDir: join(root, 'packages/web/src/audio'), loader: 'ts',
  },
  bundle: true, format: 'iife', globalName: 'Lab', write: false, target: 'es2022',
});
const code = bundle.outputFiles[0].text;

const { chromium } = require(require.resolve('playwright', { paths: ['/pw', root] }));
const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setContent('<!doctype html><title>lab</title>');
await page.addScriptTag({ content: code });

/** Everything that is measured runs in the page, next to the audio; only numbers come back. */
const analyse = await page.evaluate(`(() => {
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
  const shapeOf = (id) => ({ odoCols: ['commits', 'people', 'plugin'].includes(id) ? 3 : 0, counts: ['lines', 'pipes', 'streak', 'reviews'].includes(id) ? 1 : 0, big: true, items: { streak: 21, words: 7, repos: 5, pipes: 30, people: 72, net: 6, badges: 6 }[id] || 0 });
  const PROFILE = { archetype: 'cartographer', modifier: null, commits: 640, streak: 12, nightPct: 18, dawnPct: 6, pipelinePct: 93, reviews: 120, accounts: 5400, languages: ['TypeScript', 'Python', 'Go', 'Rust', 'PHP'] };
  window.analyseAll = async (seconds) => {
    const res = {};
    for (const id of Lab.SLIDE_ORDER) {
      const steps = [{ at: 0, slide: id }, ...Lab.planFor(id, shapeOf(id)).map((p) => ({ at: 0.5 + p.after, hit: p.name, o: p.o }))];
      const r = await Lab.renderSession(steps, seconds, PROFILE);
      const m = measure(r.left, r.right, r.sampleRate, 2.5); const cue = Lab.cueFor(id, PROFILE);
      const notes = r.events.filter((e) => e.k === 'note').length, drums = r.events.filter((e) => e.k === 'drum').length;
      res[id] = { ...m, bpm: cue.bpm, meter: cue.meter, mode: cue.mode, root: cue.root, onsets: (notes + drums) / seconds, events: r.events.length, hits: steps.length - 1 };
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
})()`);
void analyse;

const cues = await page.evaluate((s) => window.analyseAll(s), seconds);
const quick = process.argv.includes('--quick');
const story = await page.evaluate((p) => window.analyseStory(p), quick ? 2 : 6.5);
const archetypes = await page.evaluate((l) => window.analyseArchetypes(l), quick ? [] : ['scalpel', 'cartographer', 'cathedral', 'gardener', 'lighthouse', 'firefighter', 'alchemist', 'clockmaker', 'storm', 'bridge']);
const meta = await page.evaluate(() => ({ cues: Object.fromEntries(Lab.SLIDE_ORDER.map((id) => { const c = Lab.CUES[id]; const v = new Set(); for (const l of [c.kick, c.snare, c.clap, c.hat, c.ohat, c.shaker, c.perc, c.bass, c.arp]) if (l) for (const x of [l.voice ?? []].flat()) v.add(x); if (c.lead) v.add(c.lead.voice); if (c.pad) v.add('pad:' + c.pad.voice); if (c.tex) v.add('tex:' + c.tex.kind); const dr = ['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'perc'].filter((k) => c[k]); return [id, { trim: c.trim, instruments: [...v], drums: dr, sections: (c.sections ?? []).length, entry: c.entry, impact: c.kit.impact }]; })) }));
await browser.close();

// ───── verdict ─────
const TARGET = -22; const LIMITS = { peakDb: -3, rmsMin: TARGET - 3, rmsMax: TARGET + 3, dc: 0.001, shrillMax: -38 };
const problems = [];
const check = (id, m) => {
  if (m.peakDb > LIMITS.peakDb) problems.push(`${id}: pico ${m.peakDb.toFixed(1)} dBFS (máximo ${LIMITS.peakDb})`);
  if (m.clipped > 0) problems.push(`${id}: ${m.clipped} muestras recortadas`);
  if (Math.abs(m.dc) > LIMITS.dc) problems.push(`${id}: corriente continua ${m.dc.toExponential(1)}`);
  if (m.rmsDb < LIMITS.rmsMin || m.rmsDb > LIMITS.rmsMax) problems.push(`${id}: RMS ${m.rmsDb.toFixed(1)} dBFS fuera de ${LIMITS.rmsMin}…${LIMITS.rmsMax}`);
  if (m.shrillDb !== undefined && m.shrillDb > LIMITS.shrillMax) problems.push(`${id}: línea aguda de ${m.shrillDb.toFixed(1)} dB respecto al total (máximo ${LIMITS.shrillMax})`);
};
for (const [id, m] of Object.entries(cues)) check(id, m);
check('historia completa', story);

// Distinctness: every pair of pieces must differ in tempo, mode or rhythm, and in the shape of its spectrum.
const ids = Object.keys(cues); const vec = (m) => [...m.bands.map((b) => b / 6), Math.log2(m.centroid) * 1.5, Math.log2(Math.max(0.5, m.onsets)) * 1.5, m.bpm / 25];
let nearest = { d: Infinity, a: '', b: '' };
const dist = (a, b) => Math.sqrt(vec(cues[a]).reduce((s, v, i) => s + (v - vec(cues[b])[i]) ** 2, 0));
const near = {};
for (const a of ids) { let best = { d: Infinity, b: '' }; for (const b of ids) if (a !== b) { const d = dist(a, b); if (d < best.d) best = { d, b }; if (a < b && d < nearest.d) nearest = { d, a, b }; } near[a] = best; }
if (nearest.d < 0.8) problems.push(`demasiado parecidas: ${nearest.a} y ${nearest.b} (distancia ${nearest.d.toFixed(2)})`);

// ───── report ─────
const f = (v, d = 1) => (typeof v === 'number' ? v.toFixed(d) : v);
const BN = ['<60', '60-120', '120-250', '250-500', '0.5-1k', '1-2k', '2-4k', '4-8k', '>8k'];
let md = `# Informe de la banda sonora\n\nRenderizado offline (OfflineAudioContext, 44,1 kHz, ${seconds} s por pieza, medido a partir de 2,5 s) con el mismo conductor e instrumentos que suenan en vivo.\n\n`;
md += `## Piezas\n\n| Pantalla | BPM | Compás | Modo | Instrumentos | Pico dBFS | RMS dBFS | Centroide Hz | Eventos/s | Pieza más cercana (dist.) |\n|---|---|---|---|---|---|---|---|---|---|\n`;
for (const id of ids) { const m = cues[id]; const inst = meta.cues[id].instruments.join(', '); md += `| ${id} | ${m.bpm} | ${m.meter} | ${m.mode} | ${inst} | ${f(m.peakDb)} | ${f(m.rmsDb)} | ${f(m.centroid, 0)} | ${f(m.onsets)} | ${near[id].b} (${f(near[id].d, 2)}) |\n`; }
md += `\n## Energía por bandas (dB respecto al total)\n\n| Pantalla | ${BN.join(' | ')} | >5 kHz | Línea aguda |\n|---|${BN.map(() => '---').join('|')}|---|---|\n`;
for (const id of ids) { const m = cues[id]; md += `| ${id} | ${m.bands.map((b) => f(b, 0)).join(' | ')} | ${f(m.above5k, 0)} | ${f(m.shrillDb, 0)} dB |\n`; }
md += `\n## Historia completa (23 pantallas de 6,5 s)\n\nPico ${f(story.peakDb)} dBFS, RMS ${f(story.rmsDb)} dBFS, cresta ${f(story.crestDb)} dB, DC ${story.dc.toExponential(1)}, recortadas ${story.clipped}; por segundo ${f(story.loudMin)} a ${f(story.loudMax)} dBFS.\n\nSalto de nivel en cada cambio de pantalla (dB, 1,5-3 s después menos 2-0,5 s antes): ${story.jumps.join(', ')}\n`;
md += `\n## Temas de arquetipo (misma pantalla)\n\n| Arquetipo | BPM | Modo | Tónica (MIDI) | Instrumento | RMS dBFS | Centroide Hz |\n|---|---|---|---|---|---|---|\n`;
for (const [a, m] of Object.entries(archetypes)) md += `| ${a} | ${m.bpm} | ${m.mode} | ${m.root} | ${m.lead} | ${f(m.rmsDb)} | ${f(m.centroid, 0)} |\n`;
md += `\n## Veredicto\n\n${problems.length ? problems.map((p) => `- ${p}`).join('\n') : 'Sin problemas: ningún pico por encima de -3 dBFS, sin recorte ni corriente continua, niveles homogéneos y piezas distintas entre sí.'}\n`;
const sugg = Object.fromEntries(ids.map((id) => [id, Math.max(-15, Math.min(15, Math.round((meta.cues[id].trim + TARGET - cues[id].rmsDb) * 2) / 2))]));
md += `\n## Ajuste de nivel sugerido (TRIM_DB en cues.ts, dB)\n\n${JSON.stringify(sugg)}\n`;
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'report.md'), md); writeFileSync(join(out, 'report.json'), JSON.stringify({ cues, story, archetypes, meta, problems }, null, 1));
console.log(md);
process.exit(problems.length ? 1 : 0);
