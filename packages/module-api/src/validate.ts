import { SLIDE_COLORS } from './types';

/**
 * Strict check of what a module declares. Returns the list of problems (empty if it is valid).
 * It never throws and never trusts the shape: the engine runs it again on what a script registers, in the build and in the browser.
 */

/** In a definition read after being copied as JSON, a function is this text. */
export const FUNCTION_MARK = '[function]';
const isFn = (v: unknown): boolean => typeof v === 'function' || v === FUNCTION_MARK;

export const MODULE_ID = /^[a-z][a-z0-9-]{1,30}$/;
const SLIDE_ID = /^[a-z][a-z0-9-]{1,30}$/;
const ACT_NAME = /^[a-z][a-z0-9-]{0,30}$/;
const KIND = /^[a-z][a-z0-9]{0,15}$/;
const LOCALE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;
const TEXT_KEY = /^[A-Za-z][A-Za-z0-9._-]{0,79}$/;
const RULE_ID = /^[a-z0-9][a-z0-9-]{0,40}$/;
const METRIC_ID = /^[a-z][a-zA-Z0-9]{0,30}$/;
const PATH = /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/;
const ICON = /^[a-z][a-z0-9-]{0,24}$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
export const MAX_TEXT = 600;
export const MAX_STYLES = 100_000;

const MODES = ['major', 'minor', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'harmonicMinor'];
const METERS = ['4/4', '3/4', '6/8', '5/4'];
const CHORDS = ['triad', 'seventh', 'sus', 'open', 'power'];
const IMPACTS = ['boom', 'gong', 'slam', 'bell', 'pop'];
const TICKS = ['tick', 'click', 'marimba', 'blip', 'bell', 'type'];
const ENTRIES = ['riser', 'swell', 'none'];
const HITS = ['chime', 'tick'];
const LAYERS = ['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'perc', 'bass', 'arp'];

const rec = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, lo = -Infinity, hi = Infinity): boolean => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const int = (v: unknown, lo = -Infinity, hi = Infinity): boolean => num(v, lo, hi) && Number.isInteger(v);
const str = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;

/** CSS the engine accepts from a module: no import, no address, no scripts. */
export function stylesProblem(css: string): string | null {
  if (css.length > MAX_STYLES) return `styles ocupa más de ${MAX_STYLES} caracteres`;
  if (/@import/i.test(css)) return 'styles no puede usar @import';
  if (/url\s*\(/i.test(css)) return 'styles no puede usar url(): los recursos van en el propio sitio, no en la hoja de estilos del módulo';
  if (/expression\s*\(|javascript:|behaviou?r\s*:|-moz-binding|<\/?\s*style|<!--|<script/i.test(css)) return 'styles contiene una construcción no permitida';
  if ((css.match(/\{/g) ?? []).length !== (css.match(/\}/g) ?? []).length) return 'styles tiene llaves sin cerrar';
  return null;
}

function labelProblem(v: unknown, where: string, out: string[]): void {
  if (typeof v === 'string') { if (!v || v.length > 120) out.push(`${where} debe tener entre 1 y 120 caracteres`); return; }
  if (!rec(v) || !Object.keys(v).length) { out.push(`${where} debe ser un texto o un objeto con un texto por idioma`); return; }
  for (const [k, t] of Object.entries(v)) {
    if (!LOCALE.test(k)) out.push(`${where}: «${k}» no es un código de idioma`);
    if (typeof t !== 'string' || !t || t.length > 120) out.push(`${where}.${k} debe tener entre 1 y 120 caracteres`);
  }
}

function condProblem(c: unknown, where: string, out: string[], depth = 0): void {
  if (depth > 6 || !rec(c)) { out.push(`${where} no es una condición válida`); return; }
  if ('all' in c || 'any' in c) {
    const list = (c.all ?? c.any) as unknown;
    if (!Array.isArray(list) || !list.length || list.length > 20) { out.push(`${where} debe llevar entre 1 y 20 condiciones`); return; }
    list.forEach((x, i) => condProblem(x, `${where}[${i}]`, out, depth + 1));
    return;
  }
  if ('trivia' in c) { if (!str(c.trivia, 30)) out.push(`${where}.trivia no es válido`); return; }
  if (!str(c.metric, 31) || !METRIC_ID.test(c.metric as string)) out.push(`${where}.metric no es válido`);
  for (const k of ['gte', 'gt', 'lte', 'lt', 'eq']) if (k in c && !num(c[k])) out.push(`${where}.${k} debe ser un número`);
}

function layerProblem(l: unknown, where: string, out: string[]): void {
  if (!rec(l)) { out.push(`${where} debe ser un objeto`); return; }
  const ps = Array.isArray(l.p) ? l.p : [l.p];
  if (!ps.length || ps.length > 16 || !ps.every((p) => typeof p === 'string' && p.length >= 1 && p.length <= 64 && /^[.xXo0-7 ]+$/.test(p))) out.push(`${where}.p debe ser un patrón de caracteres «.xXo0-7»`);
  if ('v' in l && !num(l.v, 0, 1)) out.push(`${where}.v debe estar entre 0 y 1`);
  for (const k of ['from', 'until', 'oct', 'len']) if (k in l && !int(l[k], -3, 64)) out.push(`${where}.${k} debe ser un entero pequeño`);
  if ('min' in l && !num(l.min, 0, 1)) out.push(`${where}.min debe estar entre 0 y 1`);
  const voices = Array.isArray(l.voice) ? l.voice : l.voice === undefined ? [] : [l.voice];
  if (voices.length > 8 || !voices.every((v) => str(v, 24))) out.push(`${where}.voice no es válido`);
}

function cueProblem(c: unknown, where: string, out: string[]): void {
  if (!rec(c)) { out.push(`${where} debe ser un objeto`); return; }
  if (!num(c.bpm, 40, 220)) out.push(`${where}.bpm debe estar entre 40 y 220`);
  if (!METERS.includes(c.meter as string)) out.push(`${where}.meter no es válido`);
  if (!int(c.root, 24, 84)) out.push(`${where}.root debe ser una nota MIDI entre 24 y 84`);
  if (!MODES.includes(c.mode as string)) out.push(`${where}.mode no es válido`);
  if (!Array.isArray(c.prog) || !c.prog.length || c.prog.length > 16 || !c.prog.every((p) => int(p, -7, 14))) out.push(`${where}.prog debe ser una lista de grados`);
  if ('chord' in c && !CHORDS.includes(c.chord as string)) out.push(`${where}.chord no es válido`);
  if ('swing' in c && !num(c.swing, 0, 0.4)) out.push(`${where}.swing debe estar entre 0 y 0,4`);
  for (const k of LAYERS) if (k in c && c[k] != null) layerProblem(c[k], `${where}.${k}`, out);
  if (!rec(c.space) || !['room', 'hall', 'delay', 'fb'].every((k) => num((c.space as Record<string, unknown>)[k], 0, 1)) || !num((c.space as Record<string, unknown>).beats, 0.25, 4)) out.push(`${where}.space no es válido`);
  if (!num(c.tone, 200, 20000)) out.push(`${where}.tone debe estar entre 200 y 20000`);
  if ('drive' in c && !num(c.drive, 0, 1)) out.push(`${where}.drive debe estar entre 0 y 1`);
  if (!num(c.trim, -30, 30)) out.push(`${where}.trim debe estar entre -30 y 30`);
  if (!num(c.energy, 0, 1)) out.push(`${where}.energy debe estar entre 0 y 1`);
  if (!rec(c.kit) || !IMPACTS.includes(c.kit.impact as string) || !TICKS.includes(c.kit.tick as string)) out.push(`${where}.kit no es válido`);
  if (!ENTRIES.includes(c.entry as string)) out.push(`${where}.entry no es válido`);
  if ('lead' in c && c.lead != null) {
    const l = c.lead;
    if (!rec(l) || !str(l.voice, 24) || !Array.isArray(l.motif) || l.motif.length > 64 || !l.motif.every((m) => Array.isArray(m) && m.length === 4 && m.every((x) => int(x, 0, 64))) || !int(l.span, 1, 16)) out.push(`${where}.lead no es válido`);
  }
  if ('pad' in c && c.pad != null && (!rec(c.pad) || !str(c.pad.voice, 24))) out.push(`${where}.pad no es válido`);
  if ('sections' in c && c.sections != null && (!Array.isArray(c.sections) || c.sections.length > 8)) out.push(`${where}.sections no es válido`);
  if ('energyBy' in c && c.energyBy != null) {
    const e = c.energyBy;
    if (!rec(e) || !str(e.path, 60) || !PATH.test(e.path as string) || !num(e.over, 1, 12) || !num(e.weight, 0, 0.5)) out.push(`${where}.energyBy no es válido`);
  }
}

function reqProblem(r: unknown, where: string, out: string[]): void {
  if (typeof r === 'string') { if (!PATH.test(r) || r.length > 60) out.push(`${where} no es una ruta válida`); return; }
  if (!rec(r) || !str(r.path, 60) || !PATH.test(r.path as string) || ('gt' in r && !num(r.gt)) || ('gte' in r && !num(r.gte)) || (!('gt' in r) && !('gte' in r))) out.push(`${where} no es una condición válida`);
}

const TOP = new Set(['id', 'name', 'version', 'data', 'slides', 'texts', 'details', 'rules', 'styles']);

export function validateModule(def: unknown): string[] {
  const out: string[] = [];
  if (!rec(def)) return ['la definición debe ser un objeto'];
  for (const k of Object.keys(def)) if (!TOP.has(k)) out.push(`la clave «${k}» no existe en un módulo`);
  if (!str(def.id, 31) || !MODULE_ID.test(def.id as string)) { out.push('id debe ser de 2 a 31 caracteres: minúsculas, cifras y guiones, empezando por una letra'); return out; }
  if ('name' in def && def.name !== undefined) labelProblem(def.name, 'name', out);
  if ('version' in def && def.version !== undefined && (!str(def.version, 40))) out.push('version debe ser un texto corto');

  const slideIds = new Set<string>();
  if (def.slides !== undefined) {
    if (!Array.isArray(def.slides) || def.slides.length > 24) out.push('slides debe ser una lista de hasta 24 pantallas');
    else def.slides.forEach((s, i) => {
      const w = `slides[${i}]`;
      if (!rec(s)) { out.push(`${w} debe ser un objeto`); return; }
      if (!str(s.id, 31) || !SLIDE_ID.test(s.id as string)) out.push(`${w}.id no es válido`);
      else if (slideIds.has(s.id as string)) out.push(`${w}.id «${s.id}» está repetido`); else slideIds.add(s.id as string);
      if (!(int(s.act, 0, 9) || (typeof s.act === 'string' && ACT_NAME.test(s.act)))) out.push(`${w}.act debe ser un número de 0 a 9 o un nombre`);
      if ('after' in s && s.after !== undefined && !(str(s.after, 31) && SLIDE_ID.test(s.after as string))) out.push(`${w}.after no es válido`);
      if (!Array.isArray(s.colors) || s.colors.length !== 4 || !s.colors.every((c) => (SLIDE_COLORS as readonly string[]).includes(c as string))) out.push(`${w}.colors debe ser una lista de 4 colores de la paleta`);
      if ('dur' in s && s.dur !== undefined && !int(s.dur, 2000, 30000)) out.push(`${w}.dur debe estar entre 2000 y 30000 milisegundos`);
      if ('interactive' in s && s.interactive !== undefined && typeof s.interactive !== 'boolean') out.push(`${w}.interactive debe ser verdadero o falso`);
      if (!isFn(s.html)) out.push(`${w}.html debe ser una función`);
      if ('fx' in s && s.fx !== undefined && !isFn(s.fx)) out.push(`${w}.fx debe ser una función`);
      if ('when' in s && s.when !== undefined) { if (!Array.isArray(s.when) || s.when.length > 10) out.push(`${w}.when debe ser una lista corta`); else s.when.forEach((r, k) => reqProblem(r, `${w}.when[${k}]`, out)); }
      if ('stagger' in s && s.stagger !== undefined) {
        const g = s.stagger;
        if (!rec(g) || !str(g.sel, 100) || !num(g.start, 0, 10) || !num(g.step, 0.005, 2) || !HITS.includes(g.hit as string)) out.push(`${w}.stagger no es válido`);
      }
      if ('hits' in s && s.hits !== undefined) {
        if (!Array.isArray(s.hits) || s.hits.length > 12 || !s.hits.every((h) => rec(h) && str(h.name, 20) && num(h.after, 0, 20))) out.push(`${w}.hits no es válido`);
      }
      if ('cue' in s && s.cue !== undefined) cueProblem(s.cue, `${w}.cue`, out);
    });
  }

  if (def.texts !== undefined) {
    if (!rec(def.texts)) out.push('texts debe ser un objeto por idioma');
    else {
      for (const [loc, dict] of Object.entries(def.texts)) {
        if (!LOCALE.test(loc)) { out.push(`texts: «${loc}» no es un código de idioma`); continue; }
        if (!rec(dict)) { out.push(`texts.${loc} debe ser un objeto`); continue; }
        const keys = Object.keys(dict);
        if (keys.length > 600) out.push(`texts.${loc} tiene demasiados textos (máximo 600)`);
        for (const k of keys) {
          if (!TEXT_KEY.test(k) || FORBIDDEN_KEYS.has(k)) out.push(`texts.${loc}: la clave «${k}» no es válida`);
          else if (typeof dict[k] !== 'string' || (dict[k] as string).length > MAX_TEXT) out.push(`texts.${loc}.${k} debe ser un texto de hasta ${MAX_TEXT} caracteres`);
        }
      }
      const en = rec(def.texts.en) ? def.texts.en : {};
      if (Array.isArray(def.slides)) for (const s of def.slides as Record<string, unknown>[]) {
        if (rec(s) && typeof s.id === 'string') {
          if (!(`slide.${s.id}` in en)) out.push(`texts.en debe tener «slide.${s.id}» (el nombre de la pantalla)`);
          if (s.interactive === true && !(`s.${s.id}.hint` in en)) out.push(`texts.en debe tener «s.${s.id}.hint» (la pista de la pantalla interactiva)`);
          if (typeof s.act === 'string' && !(`act.${s.act}` in en)) out.push(`texts.en debe tener «act.${s.act}» (el nombre del acto)`);
        }
      }
    }
  } else if (Array.isArray(def.slides) && def.slides.length) out.push('texts.en debe tener «slide.<id>» para cada pantalla');

  if (def.details !== undefined) {
    if (!rec(def.details)) out.push('details debe ser un objeto');
    else for (const [k, f] of Object.entries(def.details)) { if (!KIND.test(k)) out.push(`details: «${k}» no es un tipo de clave válido`); if (!isFn(f)) out.push(`details.${k} debe ser una función`); }
  }

  if (def.rules !== undefined) {
    const r = def.rules;
    if (!rec(r)) out.push('rules debe ser un objeto');
    else {
      for (const k of Object.keys(r)) if (!['archetypes', 'modifiers', 'badges', 'metrics'].includes(k)) out.push(`rules: la clave «${k}» no existe`);
      const ids = new Set<string>();
      const common = (x: unknown, w: string, kind: string) => {
        if (!rec(x) || !str(x.id, 41) || !RULE_ID.test(x.id as string)) { out.push(`${w}.id no es válido`); return false; }
        if (ids.has(`${kind}:${x.id}`)) out.push(`${w}.id «${x.id}» está repetido`); ids.add(`${kind}:${x.id}`);
        if ('name' in x && x.name !== undefined) labelProblem(x.name, `${w}.name`, out);
        if ('description' in x && x.description !== undefined) labelProblem(x.description, `${w}.description`, out);
        return true;
      };
      if (r.badges !== undefined) {
        if (!Array.isArray(r.badges) || r.badges.length > 40) out.push('rules.badges debe ser una lista de hasta 40');
        else r.badges.forEach((b, i) => {
          const w = `rules.badges[${i}]`; if (!common(b, w, 'badge')) return;
          const bb = b as Record<string, unknown>;
          if (!str(bb.icon, 25) || !ICON.test(bb.icon as string)) out.push(`${w}.icon no es válido`);
          if (!(bb.rarity === 'auto' || (int(bb.rarity, 0, 3)))) out.push(`${w}.rarity debe ser 0, 1, 2, 3 o «auto»`);
          condProblem(bb.when, `${w}.when`, out);
        });
      }
      if (r.archetypes !== undefined) {
        if (!Array.isArray(r.archetypes) || r.archetypes.length > 20) out.push('rules.archetypes debe ser una lista de hasta 20');
        else r.archetypes.forEach((a, i) => {
          const w = `rules.archetypes[${i}]`; if (!common(a, w, 'archetype')) return;
          const aa = a as Record<string, unknown>;
          if (!str(aa.emblem, 25) || !ICON.test(aa.emblem as string)) out.push(`${w}.emblem no es válido`);
          if (!str(aa.color, 20) || !/^[a-z]+$/.test(aa.color as string)) out.push(`${w}.color no es válido`);
          if (!int(aa.rarity, 0, 3)) out.push(`${w}.rarity debe ser 0, 1, 2 o 3`);
          if (!Array.isArray(aa.score) || !aa.score.length || aa.score.length > 8 || !aa.score.every((s) => rec(s) && str(s.metric, 31) && num(s.weight, 0, 10))) out.push(`${w}.score no es válido`);
        });
      }
      if (r.modifiers !== undefined) {
        if (!Array.isArray(r.modifiers) || r.modifiers.length > 20) out.push('rules.modifiers debe ser una lista de hasta 20');
        else r.modifiers.forEach((m, i) => { const w = `rules.modifiers[${i}]`; if (common(m, w, 'modifier')) condProblem((m as Record<string, unknown>).when, `${w}.when`, out); });
      }
      if (r.metrics !== undefined) {
        if (!rec(r.metrics)) out.push('rules.metrics debe ser un objeto');
        else for (const [id, m] of Object.entries(r.metrics)) {
          const w = `rules.metrics.${id}`;
          if (!METRIC_ID.test(id)) out.push(`${w}: identificador no válido`);
          if (!rec(m) || !str(m.label, 80) || !num(m.min) || !num(m.max) || !(Number(m.max) > Number(m.min)) || !str(m.path, 60) || !PATH.test(m.path as string)) out.push(`${w} debe tener label, min, max (mayor que min) y path`);
        }
      }
    }
  }

  if (def.data !== undefined) {
    const d = def.data;
    if (!rec(d)) out.push('data debe ser un objeto');
    else {
      for (const k of Object.keys(d)) if (!['inputs', 'provide', 'demo'].includes(k)) out.push(`data: la clave «${k}» no existe`);
      if (!isFn(d.provide)) out.push('data.provide debe ser una función');
      if ('demo' in d && d.demo !== undefined && !isFn(d.demo)) out.push('data.demo debe ser una función');
      if (d.inputs !== undefined) {
        if (!rec(d.inputs) || Object.keys(d.inputs).length > 8) out.push('data.inputs debe ser un objeto de hasta 8 entradas');
        else for (const [k, v] of Object.entries(d.inputs)) {
          const w = `data.inputs.${k}`;
          if (!/^[a-z][a-zA-Z0-9]{0,30}$/.test(k)) out.push(`${w}: nombre no válido`);
          if (!rec(v) || !str(v.path, 200)) { out.push(`${w}.path debe ser una ruta`); continue; }
          if ('option' in v && v.option !== undefined && !(str(v.option, 31) && /^[a-z][a-zA-Z0-9_]*$/.test(v.option as string))) out.push(`${w}.option no es válido`);
          if ('maxBytes' in v && v.maxBytes !== undefined && !int(v.maxBytes, 1, 8 * 1024 * 1024)) out.push(`${w}.maxBytes debe estar entre 1 y 8388608`);
        }
      }
    }
  }

  if (def.styles !== undefined) {
    if (typeof def.styles !== 'string') out.push('styles debe ser un texto');
    else { const p = stylesProblem(def.styles); if (p) out.push(p); }
  }
  return out;
}
