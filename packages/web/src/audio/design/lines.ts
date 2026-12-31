import type { Layer } from '@git-wrapped/module-api/audio';
import { parsePattern } from '../theory';
import type { DesignScore, LineName, Lines } from './design.types';

export const LINES = ['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'perc', 'bass', 'arp'] as const;

const PITCHED = new Set<LineName>(['bass', 'arp']);

export function lines(base: Partial<Record<LineName, Layer | null>>, s: DesignScore, play: Lines, steps: number): Partial<Record<LineName, Layer | null>> {
  const out: Partial<Record<LineName, Layer | null>> = {};
  for (const name of LINES) {
    const p = play[name]; const was = base[name];
    if (!p) { out[name] = null; continue; }
    const fit = (x: string) => parsePattern(x, steps);
    const layer: Layer = { ...(was ?? {}), p: Array.isArray(p) ? p.map(fit) : fit(p) };
    const kit = s.kit[name];
    if (kit) { layer.voice = kit.voice; layer.v = kit.v; layer.oct = kit.oct; layer.len = kit.len ?? (PITCHED.has(name) ? was?.len : undefined); }
    for (const k of ['v', 'oct', 'len'] as const) if (layer[k] === undefined) delete layer[k];
    out[name] = layer;
  }
  return out;
}
