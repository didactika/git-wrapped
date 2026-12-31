import { SLIDE_COLORS } from './types';
import { BADGE_SHAPES, RULE_COLORS, WEEKDAYS } from '../../core/src/choices';
import { IMAGE_ID } from '../../core/src/images';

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
const num = (v: unknown, lo = -Infinity, hi = Infinity): boolean =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const int = (v: unknown, lo = -Infinity, hi = Infinity): boolean => num(v, lo, hi) && Number.isInteger(v);
const str = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;

/** CSS the engine accepts from a module: no import, no address, no scripts. */
export function stylesProblem(css: string): string | null {
  if (css.length > MAX_STYLES) return `styles is longer than ${MAX_STYLES} characters`;
  if (/@import/i.test(css)) return 'styles cannot use @import';
  if (/url\s*\(/i.test(css))
    return 'styles cannot use url(): resources go in the site itself, not in the stylesheet of the module';
  if (/expression\s*\(|javascript:|behaviou?r\s*:|-moz-binding|<\/?\s*style|<!--|<script/i.test(css))
    return 'styles holds a construct that is not allowed';
  if ((css.match(/\{/g) ?? []).length !== (css.match(/\}/g) ?? []).length) return 'styles has unclosed braces';
  return null;
}

function labelProblem(v: unknown, where: string, out: string[]): void {
  if (typeof v === 'string') {
    if (!v || v.length > 120) out.push(`${where} must have between 1 and 120 characters`);
    return;
  }
  if (!rec(v) || !Object.keys(v).length) {
    out.push(`${where} must be a text or an object with one text per language`);
    return;
  }
  for (const [k, t] of Object.entries(v)) {
    if (!LOCALE.test(k)) out.push(`${where}: “${k}” is not a language code`);
    if (typeof t !== 'string' || !t || t.length > 120) out.push(`${where}.${k} must have between 1 and 120 characters`);
  }
}

function condProblem(c: unknown, where: string, out: string[], depth = 0): void {
  if (depth > 6 || !rec(c)) {
    out.push(`${where} is not a valid condition`);
    return;
  }
  if ('all' in c || 'any' in c) {
    const list = (c.all ?? c.any) as unknown;
    if (!Array.isArray(list) || !list.length || list.length > 20) {
      out.push(`${where} must hold between 1 and 20 conditions`);
      return;
    }
    list.forEach((x, i) => condProblem(x, `${where}[${i}]`, out, depth + 1));
    return;
  }
  if ('not' in c) {
    condProblem(c.not, `${where}.not`, out, depth + 1);
    return;
  }
  if ('trivia' in c) {
    if (!str(c.trivia, 30)) out.push(`${where}.trivia is not valid`);
    return;
  }
  if ('date' in c) {
    if (typeof c.date !== 'string' || !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(c.date))
      out.push(`${where}.date must be “MM-DD”`);
    return;
  }
  if ('weekday' in c) {
    if (!(WEEKDAYS as readonly unknown[]).includes(c.weekday))
      out.push(`${where}.weekday must be one of ${WEEKDAYS.join(', ')}`);
    return;
  }
  if ('hours' in c) {
    const h = c.hours;
    if (!Array.isArray(h) || h.length !== 2 || !int(h[0], 0, 23) || !int(h[1], 0, 24) || h[0] === h[1])
      out.push(`${where}.hours must be [from, to] with hours of the day`);
    return;
  }
  if (!str(c.metric, 31) || !METRIC_ID.test(c.metric as string)) out.push(`${where}.metric is not valid`);
  for (const k of ['gte', 'gt', 'lte', 'lt', 'eq'])
    if (k in c && !num(c[k])) out.push(`${where}.${k} must be a number`);
  if ('between' in c) {
    const b = c.between;
    if (!Array.isArray(b) || b.length !== 2 || !num(b[0]) || !num(b[1]) || Number(b[0]) > Number(b[1]))
      out.push(`${where}.between must be two numbers, the smaller first`);
  }
}

/** The optional fields of a rule about where it counts and how it looks. */
function lookProblem(x: Record<string, unknown>, where: string, out: string[]): void {
  if (x.years !== undefined) {
    const y = x.years;
    const ok = Array.isArray(y)
      ? y.length <= 100 && y.every((v) => int(v, 1970, 9999))
      : rec(y) && Object.keys(y).every((k) => (k === 'from' || k === 'to') && int(y[k], 1970, 9999));
    if (!ok) out.push(`${where}.years must be a list of years or { from, to }`);
  }
  if (x.image !== undefined && !(typeof x.image === 'string' && IMAGE_ID.test(x.image)))
    out.push(`${where}.image must be the id of an image`);
}

function layerProblem(l: unknown, where: string, out: string[]): void {
  if (!rec(l)) {
    out.push(`${where} must be an object`);
    return;
  }
  const ps = Array.isArray(l.p) ? l.p : [l.p];
  if (
    !ps.length ||
    ps.length > 16 ||
    !ps.every((p) => typeof p === 'string' && p.length >= 1 && p.length <= 64 && /^[.xXo0-7 ]+$/.test(p))
  )
    out.push(`${where}.p must be a pattern of the characters “.xXo0-7”`);
  if ('v' in l && !num(l.v, 0, 1)) out.push(`${where}.v must be between 0 and 1`);
  for (const k of ['from', 'until', 'oct', 'len'])
    if (k in l && !int(l[k], -3, 64)) out.push(`${where}.${k} must be a small whole number`);
  if ('min' in l && !num(l.min, 0, 1)) out.push(`${where}.min must be between 0 and 1`);
  const voices = Array.isArray(l.voice) ? l.voice : l.voice === undefined ? [] : [l.voice];
  if (voices.length > 8 || !voices.every((v) => str(v, 24))) out.push(`${where}.voice is not valid`);
}

function cueProblem(c: unknown, where: string, out: string[]): void {
  if (!rec(c)) {
    out.push(`${where} must be an object`);
    return;
  }
  if (!num(c.bpm, 40, 220)) out.push(`${where}.bpm must be between 40 and 220`);
  if (!METERS.includes(c.meter as string)) out.push(`${where}.meter is not valid`);
  if (!int(c.root, 24, 84)) out.push(`${where}.root must be a MIDI note between 24 and 84`);
  if (!MODES.includes(c.mode as string)) out.push(`${where}.mode is not valid`);
  if (!Array.isArray(c.prog) || !c.prog.length || c.prog.length > 16 || !c.prog.every((p) => int(p, -7, 14)))
    out.push(`${where}.prog must be a list of degrees`);
  if ('chord' in c && !CHORDS.includes(c.chord as string)) out.push(`${where}.chord is not valid`);
  if ('swing' in c && !num(c.swing, 0, 0.4)) out.push(`${where}.swing must be between 0 and 0.4`);
  for (const k of LAYERS) if (k in c && c[k] != null) layerProblem(c[k], `${where}.${k}`, out);
  if (
    !rec(c.space) ||
    !['room', 'hall', 'delay', 'fb'].every((k) => num((c.space as Record<string, unknown>)[k], 0, 1)) ||
    !num((c.space as Record<string, unknown>).beats, 0.25, 4)
  )
    out.push(`${where}.space is not valid`);
  if (!num(c.tone, 200, 20000)) out.push(`${where}.tone must be between 200 and 20000`);
  if ('drive' in c && !num(c.drive, 0, 1)) out.push(`${where}.drive must be between 0 and 1`);
  if (!num(c.trim, -30, 30)) out.push(`${where}.trim must be between -30 and 30`);
  if (!num(c.energy, 0, 1)) out.push(`${where}.energy must be between 0 and 1`);
  if (!rec(c.kit) || !IMPACTS.includes(c.kit.impact as string) || !TICKS.includes(c.kit.tick as string))
    out.push(`${where}.kit is not valid`);
  if (!ENTRIES.includes(c.entry as string)) out.push(`${where}.entry is not valid`);
  if ('lead' in c && c.lead != null) {
    const l = c.lead;
    if (
      !rec(l) ||
      !str(l.voice, 24) ||
      !Array.isArray(l.motif) ||
      l.motif.length > 64 ||
      !l.motif.every((m) => Array.isArray(m) && m.length === 4 && m.every((x) => int(x, 0, 64))) ||
      !int(l.span, 1, 16)
    )
      out.push(`${where}.lead is not valid`);
  }
  if ('pad' in c && c.pad != null && (!rec(c.pad) || !str(c.pad.voice, 24))) out.push(`${where}.pad is not valid`);
  if ('sections' in c && c.sections != null && (!Array.isArray(c.sections) || c.sections.length > 8))
    out.push(`${where}.sections is not valid`);
  if ('energyBy' in c && c.energyBy != null) {
    const e = c.energyBy;
    if (!rec(e) || !str(e.path, 60) || !PATH.test(e.path as string) || !num(e.over, 1, 12) || !num(e.weight, 0, 0.5))
      out.push(`${where}.energyBy is not valid`);
  }
}

function reqProblem(r: unknown, where: string, out: string[]): void {
  if (typeof r === 'string') {
    if (!PATH.test(r) || r.length > 60) out.push(`${where} is not a valid path`);
    return;
  }
  if (
    !rec(r) ||
    !str(r.path, 60) ||
    !PATH.test(r.path as string) ||
    ('gt' in r && !num(r.gt)) ||
    ('gte' in r && !num(r.gte)) ||
    (!('gt' in r) && !('gte' in r))
  )
    out.push(`${where} is not a valid condition`);
}

const TOP = new Set(['id', 'name', 'version', 'data', 'slides', 'texts', 'details', 'rules', 'styles']);

export function validateModule(def: unknown): string[] {
  const out: string[] = [];
  if (!rec(def)) return ['the definition must be an object'];
  for (const k of Object.keys(def)) if (!TOP.has(k)) out.push(`the key “${k}” does not exist in a module`);
  if (!str(def.id, 31) || !MODULE_ID.test(def.id as string)) {
    out.push('id must be 2 to 31 characters: lower case letters, digits and hyphens, starting with a letter');
    return out;
  }
  if ('name' in def && def.name !== undefined) labelProblem(def.name, 'name', out);
  if ('version' in def && def.version !== undefined && !str(def.version, 40)) out.push('version must be a short text');

  const slideIds = new Set<string>();
  if (def.slides !== undefined) {
    if (!Array.isArray(def.slides) || def.slides.length > 24) out.push('slides must be a list of up to 24 screens');
    else
      def.slides.forEach((s, i) => {
        const w = `slides[${i}]`;
        if (!rec(s)) {
          out.push(`${w} must be an object`);
          return;
        }
        if (!str(s.id, 31) || !SLIDE_ID.test(s.id as string)) out.push(`${w}.id is not valid`);
        else if (slideIds.has(s.id as string)) out.push(`${w}.id “${s.id}” is repeated`);
        else slideIds.add(s.id as string);
        if (!(int(s.act, 0, 9) || (typeof s.act === 'string' && ACT_NAME.test(s.act))))
          out.push(`${w}.act must be a number from 0 to 9 or a name`);
        if ('after' in s && s.after !== undefined && !(str(s.after, 31) && SLIDE_ID.test(s.after as string)))
          out.push(`${w}.after is not valid`);
        if (
          !Array.isArray(s.colors) ||
          s.colors.length !== 4 ||
          !s.colors.every((c) => (SLIDE_COLORS as readonly string[]).includes(c as string))
        )
          out.push(`${w}.colors must be a list of 4 colours of the palette`);
        if ('dur' in s && s.dur !== undefined && !int(s.dur, 2000, 30000))
          out.push(`${w}.dur must be between 2000 and 30000 milliseconds`);
        if ('interactive' in s && s.interactive !== undefined && typeof s.interactive !== 'boolean')
          out.push(`${w}.interactive must be true or false`);
        if (!isFn(s.html)) out.push(`${w}.html must be a function`);
        if ('fx' in s && s.fx !== undefined && !isFn(s.fx)) out.push(`${w}.fx must be a function`);
        if ('when' in s && s.when !== undefined) {
          if (!Array.isArray(s.when) || s.when.length > 10) out.push(`${w}.when must be a short list`);
          else s.when.forEach((r, k) => reqProblem(r, `${w}.when[${k}]`, out));
        }
        if ('stagger' in s && s.stagger !== undefined) {
          const g = s.stagger;
          if (
            !rec(g) ||
            !str(g.sel, 100) ||
            !num(g.start, 0, 10) ||
            !num(g.step, 0.005, 2) ||
            !HITS.includes(g.hit as string)
          )
            out.push(`${w}.stagger is not valid`);
        }
        if ('hits' in s && s.hits !== undefined) {
          if (
            !Array.isArray(s.hits) ||
            s.hits.length > 12 ||
            !s.hits.every((h) => rec(h) && str(h.name, 20) && num(h.after, 0, 20))
          )
            out.push(`${w}.hits is not valid`);
        }
        if ('cue' in s && s.cue !== undefined) cueProblem(s.cue, `${w}.cue`, out);
      });
  }

  if (def.texts !== undefined) {
    if (!rec(def.texts)) out.push('texts must be an object per language');
    else {
      for (const [loc, dict] of Object.entries(def.texts)) {
        if (!LOCALE.test(loc)) {
          out.push(`texts: “${loc}” is not a language code`);
          continue;
        }
        if (!rec(dict)) {
          out.push(`texts.${loc} must be an object`);
          continue;
        }
        const keys = Object.keys(dict);
        if (keys.length > 600) out.push(`texts.${loc} has too many texts (600 at most)`);
        for (const k of keys) {
          if (!TEXT_KEY.test(k) || FORBIDDEN_KEYS.has(k)) out.push(`texts.${loc}: the key “${k}” is not valid`);
          else if (typeof dict[k] !== 'string' || (dict[k] as string).length > MAX_TEXT)
            out.push(`texts.${loc}.${k} must be a text of up to ${MAX_TEXT} characters`);
        }
      }
      const en = rec(def.texts.en) ? def.texts.en : {};
      if (Array.isArray(def.slides))
        for (const s of def.slides as Record<string, unknown>[]) {
          if (rec(s) && typeof s.id === 'string') {
            if (!(`slide.${s.id}` in en)) out.push(`texts.en must have “slide.${s.id}” (the name of the screen)`);
            if (s.interactive === true && !(`s.${s.id}.hint` in en))
              out.push(`texts.en must have “s.${s.id}.hint” (the hint of the interactive screen)`);
            if (typeof s.act === 'string' && !(`act.${s.act}` in en))
              out.push(`texts.en must have “act.${s.act}” (the name of the act)`);
          }
        }
    }
  } else if (Array.isArray(def.slides) && def.slides.length)
    out.push('texts.en must have “slide.<id>” for each screen');

  if (def.details !== undefined) {
    if (!rec(def.details)) out.push('details must be an object');
    else
      for (const [k, f] of Object.entries(def.details)) {
        if (!KIND.test(k)) out.push(`details: “${k}” is not a valid key kind`);
        if (!isFn(f)) out.push(`details.${k} must be a function`);
      }
  }

  if (def.rules !== undefined) {
    const r = def.rules;
    if (!rec(r)) out.push('rules must be an object');
    else {
      for (const k of Object.keys(r))
        if (!['archetypes', 'modifiers', 'badges', 'metrics'].includes(k))
          out.push(`rules: the key “${k}” does not exist`);
      const ids = new Set<string>();
      const common = (x: unknown, w: string, kind: string) => {
        if (!rec(x) || !str(x.id, 41) || !RULE_ID.test(x.id as string)) {
          out.push(`${w}.id is not valid`);
          return false;
        }
        if (ids.has(`${kind}:${x.id}`)) out.push(`${w}.id “${x.id}” is repeated`);
        ids.add(`${kind}:${x.id}`);
        if ('name' in x && x.name !== undefined) labelProblem(x.name, `${w}.name`, out);
        if ('description' in x && x.description !== undefined) labelProblem(x.description, `${w}.description`, out);
        return true;
      };
      if (r.badges !== undefined) {
        if (!Array.isArray(r.badges) || r.badges.length > 40) out.push('rules.badges must be a list of up to 40');
        else
          r.badges.forEach((b, i) => {
            const w = `rules.badges[${i}]`;
            if (!common(b, w, 'badge')) return;
            const bb = b as Record<string, unknown>;
            if (!str(bb.icon, 25) || !ICON.test(bb.icon as string)) out.push(`${w}.icon is not valid`);
            if (!(bb.rarity === 'auto' || int(bb.rarity, 0, 3))) out.push(`${w}.rarity must be 0, 1, 2, 3 or “auto”`);
            if (
              bb.people !== undefined &&
              !(Array.isArray(bb.people) && bb.people.length <= 1000 && bb.people.every((p) => str(p, 64)))
            )
              out.push(`${w}.people must be a list of person ids`);
            if (bb.shape !== undefined && !(BADGE_SHAPES as readonly unknown[]).includes(bb.shape))
              out.push(`${w}.shape must be one of ${BADGE_SHAPES.join(', ')}`);
            if (
              bb.color !== undefined &&
              bb.color !== 'auto' &&
              !(RULE_COLORS as readonly unknown[]).includes(bb.color)
            )
              out.push(`${w}.color is not valid`);
            // A badge granted only by hand needs no condition.
            if (bb.when !== undefined || bb.people === undefined) condProblem(bb.when, `${w}.when`, out);
            lookProblem(bb, w, out);
          });
      }
      if (r.archetypes !== undefined) {
        if (!Array.isArray(r.archetypes) || r.archetypes.length > 20)
          out.push('rules.archetypes must be a list of up to 20');
        else
          r.archetypes.forEach((a, i) => {
            const w = `rules.archetypes[${i}]`;
            if (!common(a, w, 'archetype')) return;
            const aa = a as Record<string, unknown>;
            if (aa.when !== undefined) condProblem(aa.when, `${w}.when`, out);
            lookProblem(aa, w, out);
            if (!str(aa.emblem, 25) || !ICON.test(aa.emblem as string)) out.push(`${w}.emblem is not valid`);
            if (!str(aa.color, 20) || !/^[a-z]+$/.test(aa.color as string)) out.push(`${w}.color is not valid`);
            if (!int(aa.rarity, 0, 3)) out.push(`${w}.rarity must be 0, 1, 2 or 3`);
            if (
              !Array.isArray(aa.score) ||
              !aa.score.length ||
              aa.score.length > 8 ||
              !aa.score.every((s) => rec(s) && str(s.metric, 31) && num(s.weight, 0, 10))
            )
              out.push(`${w}.score is not valid`);
          });
      }
      if (r.modifiers !== undefined) {
        if (!Array.isArray(r.modifiers) || r.modifiers.length > 20)
          out.push('rules.modifiers must be a list of up to 20');
        else
          r.modifiers.forEach((m, i) => {
            const w = `rules.modifiers[${i}]`;
            if (common(m, w, 'modifier')) {
              condProblem((m as Record<string, unknown>).when, `${w}.when`, out);
              lookProblem(m as Record<string, unknown>, w, out);
            }
          });
      }
      if (r.metrics !== undefined) {
        if (!rec(r.metrics)) out.push('rules.metrics must be an object');
        else
          for (const [id, m] of Object.entries(r.metrics)) {
            const w = `rules.metrics.${id}`;
            if (!METRIC_ID.test(id)) out.push(`${w}: invalid identifier`);
            if (
              !rec(m) ||
              !str(m.label, 80) ||
              !num(m.min) ||
              !num(m.max) ||
              !(Number(m.max) > Number(m.min)) ||
              !str(m.path, 60) ||
              !PATH.test(m.path as string)
            )
              out.push(`${w} must have label, min, max (greater than min) and path`);
          }
      }
    }
  }

  if (def.data !== undefined) {
    const d = def.data;
    if (!rec(d)) out.push('data must be an object');
    else {
      for (const k of Object.keys(d))
        if (!['inputs', 'provide', 'demo'].includes(k)) out.push(`data: the key “${k}” does not exist`);
      if (!isFn(d.provide)) out.push('data.provide must be a function');
      if ('demo' in d && d.demo !== undefined && !isFn(d.demo)) out.push('data.demo must be a function');
      if (d.inputs !== undefined) {
        if (!rec(d.inputs) || Object.keys(d.inputs).length > 8)
          out.push('data.inputs must be an object of up to 8 entries');
        else
          for (const [k, v] of Object.entries(d.inputs)) {
            const w = `data.inputs.${k}`;
            if (!/^[a-z][a-zA-Z0-9]{0,30}$/.test(k)) out.push(`${w}: invalid name`);
            if (!rec(v) || !str(v.path, 200)) {
              out.push(`${w}.path must be a path`);
              continue;
            }
            if (
              'option' in v &&
              v.option !== undefined &&
              !(str(v.option, 31) && /^[a-z][a-zA-Z0-9_]*$/.test(v.option as string))
            )
              out.push(`${w}.option is not valid`);
            if ('maxBytes' in v && v.maxBytes !== undefined && !int(v.maxBytes, 1, 8 * 1024 * 1024))
              out.push(`${w}.maxBytes must be between 1 and 8388608`);
          }
      }
    }
  }

  if (def.styles !== undefined) {
    if (typeof def.styles !== 'string') out.push('styles must be a text');
    else {
      const p = stylesProblem(def.styles);
      if (p) out.push(p);
    }
  }
  return out;
}
