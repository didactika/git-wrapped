/** Every screen as a drawing: plans, elevations, sections, axonometrics and assemblies. */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../types';
import type { Ctx } from '../../ctx';
import { figureSvg } from '../../figures';
import { esc, hashStr, rng, rv } from '../../util';
import { A, V, B, dd, more, chronoKind, traits, collaborators, badgeCells, addDays, dayLabel, label, monthName, periodMonths, streakDots, viewFor } from '../../screens/parts';
import { cloud, dim, fx, hatch, iso, prism, sheet, svg, title } from './draw';

const commits = (x: Ctx, n: number) => x.t('u.commits', { n });
const monthly = (x: Ctx) => {
  const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  return periodMonths(x.b).map((ym) => ({ ym, v: by.get(ym) ?? 0 }));
};
const archetypeName = (x: Ctx): string => {
  const a = x.b.profile.archetype;
  if (!a) return '';
  const m = x.b.profile.modifier;
  return label(x, 'archetype.' + a.id, a.id) + (m ? ' ' + label(x, 'modifier.' + m, m) : '');
};
const block = (rows: [string, string, string?][]): string =>
  `<dl class="bp-tb fi" style="--i:6">${rows.map(([k, v, cls]) => `<div${cls ? ` class="${cls}"` : ''}><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;

/** The year as a building pulled apart: one slab per month, as wide as the month was busy. */
function tower(x: Ctx): string {
  const months = monthly(x); const max = Math.max(1, ...months.map((m) => m.v));
  const c = Math.cos(Math.PI / 6); const P = (px: number, py: number, pz: number) => `${fx(112 + (px - py) * c)} ${fx((px + py) * 0.5 - pz)}`;
  const h = 7; const gap = 9; const n = months.length; const top = n * (h + gap);
  let out = `<defs>${hatch('bp-open', 3.2, 60)}</defs>`;
  months.forEach((m, i) => {
    const k = m.v ? 0.34 + 0.66 * Math.sqrt(m.v / max) : 0.18; const a = 45 * k; const z = i * (h + gap); const t = z + h;
    const left = `M${P(-a, a, z)}L${P(a, a, z)}L${P(a, a, t)}L${P(-a, a, t)}Z`; const right = `M${P(a, a, z)}L${P(a, -a, z)}L${P(a, -a, t)}L${P(a, a, t)}Z`;
    const roof = `M${P(-a, -a, t)}L${P(a, -a, t)}L${P(a, a, t)}L${P(-a, a, t)}Z`;
    const lx = 112 + 2 * a * c; const ly = -t;
    out += `<g class="slab${m.v === max ? ' pk' : ''}${m.v ? '' : ' nil'}" style="--i:${i}"><path class="face" d="${left}"/><path class="face" d="${right}"/><path class="hatched" d="${right}" fill="url(#bp-open)"/><path class="roof" d="${roof}"/><path class="lead" d="M${fx(lx)} ${fx(ly)}H202"/><text x="205" y="${fx(ly + 2.6)}">${esc(monthName(x.locale, m.ym).replace('.', '').toUpperCase())}</text></g>`;
  });
  const y1 = -top - 14;
  out += `<path class="axis" d="M112 ${fx(y1)}V30"/>`;
  out += `<g class="dimv"><path d="M16 ${fx(-top + gap)}V0M11 ${fx(-top + gap)}H21M11 0H21M13 ${fx(-top + gap + 3)}l6-6M13 3l6-6"/><text transform="translate(9 ${fx((-top + gap) / 2)}) rotate(-90)">${esc(x.b.period.label)}</text></g>`;
  return `<svg class="bp-iso" viewBox="0 ${fx(y1)} 244 ${fx(30 - y1 + 24)}" aria-hidden="true">${out}</svg>`;
}

/** What was added stands on the ground; what was removed is the dashed volume dug under it. */
function section(x: Ctx): string {
  const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const max = Math.max(1, a, d);
  const hi = Math.max(14, (a / max) * 170); const lo = Math.max(14, (d / max) * 170); const S = 84; const gap = 108;
  const up = prism(0, 0, 0, S, S, hi); const dn = prism(gap, 0, -lo, S, S, lo); const ground = prism(-18, -18, -7, gap + S + 36, S + 36, 7);
  let floors = ''; for (let z = 17; z < hi - 4; z += 17) floors += `M${iso(0, S, z)}L${iso(S, S, z)}L${iso(S, 0, z)}`;
  // Screen coordinates of the corners the dimension lines measure.
  const C = Math.cos(Math.PI / 6); const ax = -S * C - 16; const bx = (gap + S) * C + 16; const ay = S / 2; const by = (gap + S) / 2;
  const tick = (px: number, py: number) => `M${fx(px - 5)} ${fx(py + 5)}l10-10`;
  let body = `<defs>${hatch('bp-new', 7)}${hatch('bp-old', 7, -45)}</defs>`;
  body += `<g class="gy down"><path class="old" d="${dn.left}"/><path class="old" d="${dn.right}"/><path d="${dn.right}" fill="url(#bp-old)"/><path class="old" d="M${iso(gap, 0, -lo)}L${iso(gap + S, 0, -lo)}M${iso(gap, 0, -lo)}L${iso(gap, S, -lo)}M${iso(gap, 0, -lo)}L${iso(gap, 0, 0)}"/></g>`;
  body += `<path class="plate" d="${ground.top}"/><path class="edge" d="${ground.left}"/><path class="edge" d="${ground.right}"/><path class="pit" d="${prism(gap, 0, 0, S, S, 0).top}"/>`;
  body += `<g class="gy up"><path class="new" d="${up.left}"/><path class="new side" d="${up.right}"/><path d="${up.right}" fill="url(#bp-new)"/><path class="new roof" d="${up.top}"/><path class="floors" d="${floors}"/></g>`;
  body += `<path class="thin" d="M${fx(ax)} ${fx(ay - hi)}V${fx(ay)}M${fx(ax - 7)} ${fx(ay - hi)}H${fx(-S * C)}M${fx(ax - 7)} ${fx(ay)}H${fx(-S * C)}${tick(ax, ay - hi)}${tick(ax, ay)}M${fx(bx)} ${fx(by)}V${fx(by + lo)}M${fx((gap + S) * C)} ${fx(by)}H${fx(bx + 7)}M${fx((gap + S) * C)} ${fx(by + lo)}H${fx(bx + 7)}${tick(bx, by)}${tick(bx, by + lo)}"/>`;
  const x0 = ax - 10; const x1 = bx + 10; const y0 = Math.min(-hi - 6, -(S + 36) / 2); const y1 = Math.max((gap + 2 * S) / 2 + lo + 8, (gap + 2 * S + 36) / 2 + 8);
  return `<svg class="bp-section" viewBox="${fx(x0)} ${fx(y0)} ${fx(x1 - x0)} ${fx(y1 - y0)}" aria-hidden="true">${body}</svg>`;
}

/** The beam of the biggest commit: an I section in a detail bubble, its two dimensions being what it added and removed. */
function detail(x: Ctx, add: number, del: number): string {
  return svg(200, 200, `<defs>${hatch('bp-big', 7)}</defs><circle class="ring" cx="100" cy="100" r="96"/><circle class="ring2" cx="100" cy="100" r="91"/>
<g class="ibeam"><path class="cut" d="M54 62H134V80H104V136H134V154H54V136H84V80H54Z"/><path d="M54 62H134V80H104V136H134V154H54V136H84V80H54Z" fill="url(#bp-big)"/></g>
<path class="thin" d="M54 44V58M134 44V58M54 50H134M50 54l8-8M130 54l8-8M140 62H156M140 154H156M150 62V154M146 66l8-8M146 158l8-8"/><path class="axis" d="M94 58V176M30 108H148"/>
<text class="v" x="94" y="30">+${esc(x.n(add))}</text><text class="u" x="94" y="43.5">${esc(x.t('s.lines.added'))}</text>
<g transform="translate(168 108) rotate(-90)"><text class="v" y="0">−${esc(x.n(del))}</text><text class="u" y="13">${esc(x.t('s.lines.deleted'))}</text></g>`, 'bp-detail');
}

const HATCHES = 6;
/** The legend of materials: each language a layer of the section, as thick as its share. */
function materials(x: Ctx): string {
  const langs = x.s['code.languages'].slice(0, 5);
  const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
  const parts = [...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })), ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : [])];
  return `<div class="bp-layers" data-rove>${parts.map((p, i) => {
    const open = dd(x, p.key); const tag = open ? 'button' : 'div';
    return `<${tag}${open ? ` type="button"${open}` : ''} class="layer" style="--g:${fx(Math.max(p.pct, 6))};--i:${i}"><i class="mat m${i % HATCHES}" aria-hidden="true"></i><span class="lead" aria-hidden="true"></span><span class="what"><b title="${esc(p.name)}">${esc(p.name)}</b><em>${x.d(p.pct)}&#160;%</em></span></${tag}>`;
  }).join('')}</div>`;
}

/** Where up to five buildings stand on the site: x, y, width and depth. */
const PLOTS: [number, number, number, number][] = [[0, 0, 80, 80], [104, 0, 62, 62], [0, 104, 62, 62], [104, 92, 52, 52], [190, 30, 40, 52]];
function sitePlan(x: Ctx, repos: Stats['code.repos']): string {
  const max = Math.max(1, ...repos.map((r) => r.commits)); const C = Math.cos(Math.PI / 6);
  const tall = repos.map((r) => 14 + 120 * (r.commits / max));
  const site = prism(-16, -16, -8, 262, 198, 8);
  let body = `<defs>${hatch('bp-plan', 5, 60)}</defs><path class="plate" d="${site.top}"/><path class="edge" d="${site.left}"/><path class="edge" d="${site.right}"/><path class="street" d="M${iso(92, -16, 0)}L${iso(92, 182, 0)}M${iso(-16, 86, 0)}L${iso(246, 86, 0)}M${iso(178, -16, 0)}L${iso(178, 182, 0)}"/>`;
  // Far buildings first, so that the near ones stand in front.
  const order = repos.map((_, i) => i).sort((i, j) => PLOTS[i]![0] + PLOTS[i]![1] - (PLOTS[j]![0] + PLOTS[j]![1]));
  let top = -(198 + 16) / 2;
  for (const i of order) {
    const r = repos[i]!; const [px, py, w, d] = PLOTS[i]!; const h = tall[i]!; const p = prism(px, py, 0, w, d, h);
    let floors = ''; for (let z = 12; z < h - 4; z += 12) floors += `M${iso(px, py + d, z)}L${iso(px + w, py + d, z)}L${iso(px + w, py, z)}`;
    const cx = (px + w / 2 - (py + d / 2)) * C; const cy = (px + w / 2 + py + d / 2) / 2 - h;
    top = Math.min(top, (px + py) / 2 - h);
    body += `<g class="bld${i === 0 ? ' pk' : ''}" style="--i:${i}" role="button" aria-label="${esc(`${r.name} · ${commits(x, r.commits)}`)}"${dd(x, 'repo:' + r.name)}><path class="wall" d="${p.left}"/><path class="wall" d="${p.right}"/><path class="shade" d="${p.right}" fill="url(#bp-plan)"/><path class="wall roof" d="${p.top}"/><path class="floors" d="${floors}"/><circle cx="${fx(cx)}" cy="${fx(cy)}" r="14"/><text x="${fx(cx)}" y="${fx(cy + 6.6)}">${i + 1}</text></g>`;
  }
  const x0 = -198 * C - 4; const x1 = 262 * C + 4; const y0 = top - 8; const y1 = (246 + 182) / 2 + 12;
  return `<svg class="bp-plan" viewBox="${fx(x0)} ${fx(y0)} ${fx(x1 - x0)} ${fx(y1 - y0)}" role="group">${body}</svg>`;
}

/** The assembly: your plate in the middle, a part per person, tied by a strip with as many bolts as the work in common. */
function assembly(x: Ctx): string {
  const nodes = collaborators(x); const total = nodes.length || 1;
  let ties = ''; let plates = '';
  nodes.forEach((n, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / total + (total === 2 ? Math.PI / 2 : 0);
    const far = 61 - 33 * n.closeness; const r = 4.6 + 4.2 * n.closeness; const me = 10;
    const cx = 60 + far * Math.cos(a); const cy = 60 + far * Math.sin(a);
    const pairs = 1 + Math.round(n.closeness * 2); const half = 2.6 + n.closeness * 1.4;
    const from = me - 1; const to = far - r + 1.5; const len = Math.max(4, to - from);
    let holes = '';
    for (let k = 0; k < pairs; k++) for (const side of [-1, 1]) holes += `<circle cx="${fx(from + (len * (k + 1)) / (pairs + 1))}" cy="${fx(side * half * 0.48)}" r="${fx(Math.min(1.25, len / (pairs + 1) / 2.6))}"/>`;
    ties += `<g class="tie" style="--i:${i}" transform="translate(60 60) rotate(${fx((a * 180) / Math.PI)})"><rect x="${from}" y="${fx(-half)}" width="${fx(len)}" height="${fx(half * 2)}"/>${holes}</g>`;
    const letter = String.fromCharCode(65 + i);
    plates += `<g class="part${i === 0 ? ' pk' : ''}" style="--i:${i}" role="button" aria-label="${esc(`${n.login} · ${x.t('u.interactions', { n: n.count })}`)}"${dd(x, 'person:' + n.login)}><rect x="${fx(cx - r)}" y="${fx(cy - r)}" width="${fx(r * 2)}" height="${fx(r * 2)}" rx="1.4"/><text x="${fx(cx)}" y="${fx(cy + r * 0.34)}" font-size="${fx(Math.max(5.6, r * 0.95))}">${letter}</text></g>`;
  });
  const hexa = Array.from({ length: 6 }, (_, k) => `${fx(60 + 11 * Math.cos((k * Math.PI) / 3))} ${fx(60 + 11 * Math.sin((k * Math.PI) / 3))}`).join('L');
  const me = `<g class="me"><path d="M${hexa}Z"/><text x="60" y="62.4">${esc(x.t('s.net.me'))}</text></g>`;
  return svg(120, 120, `<circle class="axis" cx="60" cy="60" r="38"/>${ties}${me}${plates}`, 'bp-assembly', `role="group" aria-label="${esc(x.t('s.net.alt'))}"`);
}
function partsList(x: Ctx): string {
  return `<div class="bp-bom" data-rove><p class="cap-t">${esc(x.t('bp.net.table'))}</p>${collaborators(x).map((n, i) => `<button type="button" class="row" style="--i:${i}" data-d="person:${esc(n.login)}"><i>${String.fromCharCode(65 + i)}</i><b title="${esc(n.login)}">${esc(n.login)}</b><em>${x.n(n.count)}</em></button>`).join('')}</div>`;
}

/** A beam on its support: the heavier load pulls its end down. */
function beam(x: Ctx, g: number, r: number): string {
  const tilt = g + r ? (-9 * (g - r)) / Math.max(g, r) : 0;
  const load = (v: number, cx: number, i: number) => {
    const s = 34 + 62 * (Math.max(g, r) ? Math.sqrt(v / Math.max(g, r)) : 0); const k = s * 0.28; const l = cx - s / 2; const t = 128 - s;
    const front = `M${fx(l)} ${fx(t)}h${fx(s)}v${fx(s)}h${fx(-s)}Z`;
    return `<g class="load" style="--i:${i}"><path class="solid" d="${front}"/><path d="${front}" fill="url(#bp-load)"/><path class="solid top" d="M${fx(l)} ${fx(t)}l${fx(k)} ${fx(-k)}h${fx(s)}l${fx(-k)} ${fx(k)}Z"/><path class="solid flank" d="M${fx(l + s)} ${fx(t)}l${fx(k)} ${fx(-k)}v${fx(s)}l${fx(-k)} ${fx(k)}Z"/><path class="arrow" d="M${cx + 8} ${fx(t - k - 34)}v26M${cx + 3} ${fx(t - k - 16)}l5 8 5-8"/></g>`;
  };
  return `<svg class="bp-beam" viewBox="0 -36 312 224" aria-hidden="true"><defs>${hatch('bp-load', 7)}</defs><g class="tilt" transform="rotate(${fx(tilt)} 150 136)"><g class="sway"><path class="bar top" d="M10 128l10-8h276l-10 8z"/><path class="bar flank" d="M286 128l10-8v14l-10 8z"/><rect class="bar" x="10" y="128" width="276" height="14"/><path class="thin" d="M10 135H286"/>${load(g, 66, 0)}${load(r, 232, 1)}</g></g><path class="prop" d="M148 143l-24 36h48z"/><path class="ground" d="M104 179H192"/><path class="thin" d="M108 187l8-8M124 187l8-8M140 187l8-8M156 187l8-8M172 187l8-8"/></svg>`;
}

/** A tank drawn in axonometry, filled up to the share of pipelines that passed. */
function vessel(pct: number): string {
  const cx = 100; const rx = 56; const ry = 24; const top = 36; const h = 138; const bot = top + h; const level = bot - (h * pct) / 100;
  const side = (y: number) => `M${cx - rx} ${fx(y)}V${bot}A${rx} ${ry} 0 0 0 ${cx + rx} ${bot}V${fx(y)}A${rx} ${ry} 0 0 1 ${cx - rx} ${fx(y)}Z`;
  const disc = (y: number, cls: string) => `<ellipse class="${cls}" cx="${cx}" cy="${fx(y)}" rx="${rx}" ry="${ry}"/>`;
  let ticks = ''; for (let i = 0; i <= 10; i++) ticks += `M${cx + rx + 6} ${fx(bot - (h * i) / 10)}h${i % 5 ? 6 : 13}`;
  let legs = ''; for (const x of [cx - 40, cx + 40]) legs += `M${x} ${bot + 16}v24M${x - 8} ${bot + 40}h16`;
  return svg(216, 232, `<defs>${hatch('bp-flow', 8, -45)}</defs><path class="legs" d="${legs}M${cx} ${bot + ry}v22"/><path class="shell" d="${side(top)}"/>${disc(top, 'shell')}
<g class="fill"><path class="water" d="${side(level)}"/><path d="${side(level)}" fill="url(#bp-flow)"/>${disc(level, 'surface')}</g>
<path class="rim" d="M${cx - rx} ${top}V${bot}A${rx} ${ry} 0 0 0 ${cx + rx} ${bot}V${top}"/>${disc(top, 'rim')}
<path class="pipe" d="M0 62H${cx - rx}M0 76H${cx - rx}M${cx + rx} ${bot - 14}H216M${cx + rx} ${bot}H216M${cx} ${top}V6H216"/><path class="valve" d="M10 57l20 24V57l-20 24zM186 ${bot - 19}l20 24v-24l-20 24z"/><path class="thin" d="${ticks}M20 57V42M12 42h16"/>`, 'bp-vessel');
}

/** Every commit as a survey mark: the day of the period across, the hour of the day up. */
function survey(x: Ctx): string {
  const s = x.s; const r = rng(hashStr(x.b.person.id)); const hours = s['rhythm.hours']; const tot = hours.reduce((t, v) => t + v, 0) || 1;
  const start = Date.parse(x.b.period.start); const span = Math.max(1, Date.parse(x.b.period.end) - start);
  const W = 300; const H = 240;
  const at = (day: string) => Math.min(1, Math.max(0, (Date.parse(day) - start) / span));
  let marks = ''; let count = 0;
  for (const [day, n] of Object.entries(s['calendar.days']).sort(([a], [b]) => a.localeCompare(b))) {
    if (n <= 0) continue;
    const px = 3 + at(day) * (W - 6); let d = '';
    for (let i = 0; i < Math.min(n, 60); i++) {
      let u = r() * tot; let h = 0; while (h < 23 && u > (hours[h] as number)) { u -= hours[h] as number; h++; }
      d += `M${fx(px)} ${fx(H - ((h + r()) / 24) * H)}h0`; count++;
    }
    marks += `<g class="day" style="--i:${Math.floor((count / Math.max(1, s['volume.commits'])) * 12)}" role="button" aria-label="${esc(`${dayLabel(x.locale, day)} · ${commits(x, n)}`)}"${dd(x, 'day:' + day)}><path class="hit" d="${d}"/><path class="mk" d="${d}"/></g>`;
  }
  const months = periodMonths(x.b);
  let grid = '';
  for (let h = 6; h < 24; h += 6) grid += `<path class="gr" d="M0 ${H - (h / 24) * H}H${W}"/>`;
  for (const ym of months) grid += `<path class="gr" d="M${fx(at(ym + '-01') * W)} 0V${H}"/>`;
  const step = Math.ceil(months.length / 6);
  return `<div class="bp-chart"><div class="hours" aria-hidden="true">${['24', '18', '12', '06', '00'].map((h) => `<span>${h}</span>`).join('')}</div><svg class="bp-survey" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="group" aria-label="${esc(x.t('bp.print.alt'))}">${grid}${marks}</svg><div class="when" aria-hidden="true">${months.filter((_, i) => i % step === 0).map((ym) => `<span>${esc(monthName(x.locale, ym).replace('.', ''))}</span>`).join('')}</div></div>`;
}

/** The protractor of the chronotype, with the needle the player lets anyone drag (centre at 100,100 of a 200 x 118 box). */
function protractor(x: Ctx, angle: number): string {
  let ticks = '';
  for (let a = -90; a <= 90; a += 6) {
    const rad = ((a - 90) * Math.PI) / 180; const r1 = a % 30 === 0 ? 70 : 76;
    ticks += `M${fx(100 + r1 * Math.cos(rad))} ${fx(100 + r1 * Math.sin(rad))}L${fx(100 + 82 * Math.cos(rad))} ${fx(100 + 82 * Math.sin(rad))}`;
  }
  const sun = `<g class="sun" transform="translate(52 82)"><circle r="7"/><path d="M0-13v3M0 10v3M-13 0h3M10 0h3M-9-9l2 2M7 7l2 2M9-9l-2 2M-7 7l-2 2"/></g>`;
  const moon = `<path class="moon" d="M152 73a10 10 0 1 0 6 16a8 8 0 0 1-6-16z"/>`;
  return `<svg class="gauge bp-compass" data-drag viewBox="0 0 200 118" role="img" aria-label="${esc(x.t('s.chrono.alt'))}"><path class="dial-a" d="M12 100A88 88 0 0 1 188 100Z"/><path class="thin" d="M18 100A82 82 0 0 1 182 100M44 100A56 56 0 0 1 156 100"/><path class="ticks" d="${ticks}"/>${sun}${moon}<g class="needle" data-angle="${angle}" style="--a:${angle}deg"><path class="arm" d="M100 22L106 100H94Z"/><circle cx="100" cy="100" r="8"/><circle class="pin" cx="100" cy="100" r="2.4"/></g><text x="12" y="114">${esc(x.t('s.chrono.endLark').toUpperCase())}</text><text x="188" y="114" text-anchor="end">${esc(x.t('s.chrono.endOwl').toUpperCase())}</text></svg>`;
}

const screens: DesignModule['screens'] = {
  open: (x) => A(`${sheet(x.t('bp.open.k'))}${title(x.t('bp.open.l1'), x.t('bp.open.l2'))}`)
    + V(tower(x))
    + B(`${block([[x.t('bp.open.by'), x.name, 'wide'], [x.t('bp.open.period'), x.b.period.label], [x.t('bp.open.scale'), x.t('bp.open.scaleV')]])}<p class="foot bp-foot fi" data-more style="--i:8">${esc(x.t('s.open.foot', { Tap: x.t(x.touch ? 'ui.tapCap' : 'ui.clickCap') }))}</p>`),

  lines: (x) => {
    const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const net = x.s['volume.net'];
    return A(`${sheet(x.t('bp.lines.k'))}${title(x.t('bp.lines.l1'), x.t('bp.lines.l2'))}`)
      + V(`<div class="bp-cut"><div class="tags"><p class="tag add fi" style="--i:2"><em>${esc(x.t('s.lines.added'))}</em><b class="huge" data-count="${a}" data-pre="+">+${x.n(a)}</b></p><p class="tag del fi" style="--i:3">${svg(100, 40, cloud(5, 5, 90, 30, 4), 'ring', 'preserveAspectRatio="none" aria-hidden="true"')}<em>${esc(x.t('s.lines.deleted'))}</em><b class="huge" data-count="${d}" data-pre="−">−${x.n(d)}</b></p></div>${section(x)}</div>`)
      + B(`<p class="bp-level fi" style="--i:5"><i aria-hidden="true"></i><span>${esc(x.t('bp.lines.net'))}</span><b>${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b></p>${more(x, 'lines', 7)}`);
  },

  commits: (x) => {
    const months = monthly(x); const max = Math.max(1, ...months.map((m) => m.v)); const n = x.s['volume.commits'];
    const cols = months.map((m, i) => {
      const st = `style="--h:${fx(m.v ? Math.max(5, (m.v / max) * 100) : 0)}%;--i:${i}"`;
      const inner = '<span class="shaft"></span>';
      return m.v > 0
        ? `<button type="button" class="col${m.v === max ? ' pk cue' : ''}" ${st} data-d="month:${m.ym}" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${commits(x, m.v)}`)}">${inner}</button>`
        : `<i class="col nil" ${st}></i>`;
    }).join('');
    return A(`${sheet(x.t('bp.commits.k'))}${title(x.t('bp.commits.say'), x.t('bp.commits.say2'))}`)
      + V(`<div class="bp-elev"><div class="total" data-replay><b class="huge" data-count="${n}">${x.n(n)}</b><span>${esc(x.t(n === 1 ? 'bp.commits.unit_one' : 'bp.commits.unit_other'))}</span></div>${dim('', false, 'wide')}<div class="colonnade" data-rove>${cols}</div><div class="months" aria-hidden="true">${months.map((m) => `<span>${esc(monthName(x.locale, m.ym).slice(0, 1).toUpperCase())}</span>`).join('')}</div></div>`)
      + B(`<p class="bp-notes fi" style="--i:8">${x.s['volume.perDay'] > 0 ? `<span>${esc(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) }))}</span>` : ''}<span>${esc(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</span></p>${more(x, 'commits', 9)}`);
  },

  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    const open = dd(x, 'commit:biggest'); const tag = open ? 'button' : 'div';
    return A(`${sheet(x.t('bp.biggest.k'))}${title(x.t('bp.biggest.l1'), x.t('bp.biggest.l2'))}`)
      + V(`<${tag}${open ? ` type="button" aria-label="${esc(`${g.message} · +${x.n(g.additions)} −${x.n(g.deletions)}`)}"` : ''}${open} class="bp-bubble">${detail(x, g.additions, g.deletions)}<span class="mark">${esc(x.t('bp.biggest.mark'))}</span></${tag}>`)
      + B(`<dl class="bp-spec fi" style="--i:5"><div class="msg"><dt>${esc(x.t('bp.biggest.msg'))}</dt><dd title="${esc(g.message)}">${esc(g.message)}</dd></div><div><dt>${esc(x.t('bp.biggest.repo'))}</dt><dd title="${esc(g.repo)}">${esc(g.repo)}</dd></div><div><dt>${esc(x.t('bp.biggest.files'))}</dt><dd>${x.n(g.files)}</dd></div><div><dt>${esc(x.t('bp.biggest.date'))}</dt><dd>${esc(dayLabel(x.locale, g.date))}</dd></div></dl>`);
  },

  languages: (x) => {
    const top = x.s['code.languages'][0] as { name: string };
    return A(`${sheet(x.t('bp.languages.k'))}${title(x.t('bp.languages.l1'), top.name)}`)
      + V(materials(x))
      + B(x.s['code.languagesEstimated'] ? `<p class="bp-foot fi" style="--i:8">${esc(x.t('s.languages.estimated'))}</p>` : '');
  },

  repos: (x) => {
    const r = x.s['code.repos'].slice(0, 5);
    return A(`${sheet(x.t('bp.repos.k'))}${title(x.t('bp.repos.l1'), x.t('bp.repos.l2'))}`)
      + V(sitePlan(x, r))
      + B(`<div class="bp-sched" data-rove><p class="cap-t">${esc(x.t('bp.repos.table'))}</p><ol>${r.map((v, i) => `<li style="--i:${i}"><button type="button" class="row" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${commits(x, v.commits)}`)}"><i>${i + 1}</i><b title="${esc(v.name)}">${esc(v.name)}</b><em>${x.n(v.commits)}</em></button></li>`).join('')}</ol></div>`);
  },

  words: (x) => {
    const w = x.s['text.words']; const top = w[0] as { word: string; count: number }; const max = Math.max(1, top.count);
    const rest = w.slice(1, 8);
    return A(`${sheet(x.t('bp.words.k'))}${title(x.t('bp.words.l1'), x.t('bp.words.l2'))}`)
      + V(`<div class="bp-letter"><button type="button" class="hero" data-d="word:${esc(top.word)}" aria-label="${esc(`${top.word} · ${x.t('s.words.times', { n: top.count })}`)}"><span class="say word" style="--len:${[...top.word].length}">${esc(top.word)}</span></button>${dim(esc(x.t('s.words.times', { n: top.count })))}${rest.length ? `<ol data-rove>${rest.map((v, i) => `<li style="--i:${i};--k:${fx(v.count / max)}"><button type="button" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}"><b title="${esc(v.word)}">${esc(v.word)}</b><em>${x.n(v.count)}</em></button></li>`).join('')}</ol>` : ''}</div>`);
  },

  calendar: (x) => {
    const days = x.s['calendar.days']; const max = Math.max(1, ...Object.values(days)); const bz = x.s['calendar.busiest'];
    let d = 0;
    const rows = periodMonths(x.b).map((ym) => {
      const [y, m] = ym.split('-').map(Number) as [number, number]; const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
      let cells = '';
      for (let k = 1; k <= 31; k++) {
        if (k > len) { cells += '<i class="q"></i>'; continue; }
        const key = `${ym}-${String(k).padStart(2, '0')}`; const c = days[key] ?? 0;
        cells += c > 0
          ? `<button type="button" class="c l${Math.min(4, Math.ceil((c / max) * 4))}${bz?.date === key ? ' top' : ''}" data-d="day:${key}" aria-label="${esc(`${dayLabel(x.locale, key)} · ${commits(x, c)}`)}"></button>`
          : '<i></i>';
      }
      const inMonth = Object.entries(days).reduce((t, [k, v]) => (k.startsWith(ym) ? t + v : t), 0);
      const name = esc(monthName(x.locale, ym).replace('.', ''));
      const head = inMonth > 0 ? `<button type="button" class="mn" data-d="month:${ym}" aria-label="${esc(`${monthName(x.locale, ym)} · ${commits(x, inMonth)}`)}">${name}</button>` : `<span class="mn">${name}</span>`;
      return `<div class="mr" style="--i:${d++}">${head}<div class="days">${cells}</div></div>`;
    }).join('');
    return A(`${sheet(x.t('bp.calendar.k'))}${title(x.t('bp.calendar.l1'), x.t('bp.calendar.l2'))}`)
      + V(`<div class="bp-gantt" data-rove><div class="mr scale" aria-hidden="true"><span class="mn"></span><div class="days">${[1, 8, 15, 22, 29].map((k) => `<span style="grid-column:${k}/span 3">${k}</span>`).join('')}</div></div>${rows}</div>`)
      + B(`<p class="bp-notes fi" style="--i:12"><span>${esc(x.t('s.calendar.days', { n: x.s['volume.activeDays'] }))}</span>${bz ? `<span class="rev">${esc(x.t('s.calendar.busiest'))} ${esc(dayLabel(x.locale, bz.date))} · ${esc(commits(x, bz.commits))}</span>` : ''}</p>`);
  },

  streak: (x) => {
    const n = x.s['streak.longest']; const { first, before } = streakDots(n); const st0 = x.s['streak.start'];
    const per = 6; let courses = '';
    for (let i = first, c = 0; i <= n; c++) {
      // Running bond: every other course starts half a brick in.
      const take = c % 2 ? per - 1 : per; let row = '';
      for (let k = 0; k < take && i <= n; k++, i++) {
        const day = st0 ? addDays(st0, i - 1) : ''; const v = day ? (x.s['calendar.days'][day] ?? 0) : 0; const cls = i === n ? ' hot' : '';
        row += v > 0
          ? `<button type="button" class="brick${cls}" style="--i:${i - first}" data-d="day:${day}" aria-label="${esc(`${dayLabel(x.locale, day)} · ${commits(x, v)}`)}">${i}</button>`
          : `<i class="brick${cls}" style="--i:${i - first}">${i}</i>`;
      }
      courses += `<div class="course${c % 2 ? ' odd' : ''}">${row}</div>`;
    }
    const range = x.s['streak.start'] && x.s['streak.end'] ? `${dayLabel(x.locale, x.s['streak.start'])} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
    return A(`${sheet(x.t('bp.streak.k'))}<div class="bp-count"><b class="huge" data-count="${n}">${n}</b><span class="say bp-h">${rv(esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days')), 1)}</span></div>`)
      + V(`<div class="bp-wall">${before ? `<p class="before fi">${esc(x.t('s.streak.before', { n: before }))}</p>` : ''}<div class="courses" data-rove>${courses}</div><div class="footing" aria-hidden="true"></div></div>`)
      + B(`<p class="bp-notes fi" style="--i:8"><span>${esc(x.t('bp.streak.wall'))}</span>${range ? `<span>${esc(range)}</span>` : ''}</p>${more(x, 'streak', 9)}`);
  },

  clock: (x) => {
    const h = x.s['rhythm.hours']; const max = Math.max(1, ...h); const peak = x.s['rhythm.peakHour'];
    const steps = h.map((v, i) => {
      const st = `style="--h:${fx((v / max) * 92)}%;--i:${i}"`; const flag = i === peak ? `<span class="flag${i > 17 ? ' left' : ''}">${String(i).padStart(2, '0')}:00</span>` : '';
      return v > 0
        ? `<button type="button" class="st${i === peak ? ' pk' : ''}" ${st} data-d="hour:${i}" aria-label="${esc(`${String(i).padStart(2, '0')}:00 · ${commits(x, v)}`)}"><span>${flag}</span></button>`
        : `<i class="st nil" ${st}><span></span></i>`;
    }).join('');
    // The ground runs through the stations, one for each hour, from one edge of the sheet to the other.
    const points = [h[0]!, ...h, h[23]!].map((v, i) => [Math.max(0, Math.min(240, i * 10 - 5)), 100 - (v / max) * 92] as const);
    const line = points.map(([px, py], i) => `${i ? 'L' : 'M'}${fx(px)} ${fx(py)}`).join('');
    const soil = points.map(([px, py]) => `${fx(px / 2.4)}% ${fx(py)}%`).join(',');
    return A(`${sheet(x.t('bp.clock.k'))}${title(x.t('bp.clock.l1'), x.t('bp.clock.l2', { h: `${peak}:00` }))}`)
      + V(`<div class="bp-terrain"><div class="profile" data-rove><span class="soil" style="--p:polygon(${soil},100% 100%,0 100%)" aria-hidden="true"></span><svg class="crest" viewBox="0 0 240 100" preserveAspectRatio="none" aria-hidden="true"><path d="${line}"/></svg>${steps}</div><div class="stations" aria-hidden="true">${[0, 6, 12, 18].map((v) => `<span>${String(v).padStart(2, '0')}</span>`).join('')}<span>24</span></div></div>`)
      + B(`<p class="bp-notes fi" style="--i:8"><span>${esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))}</span></p>`);
  },

  chrono: (x) => {
    const kind = chronoKind(x.s); const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4))); const pct = Math.round(((angle + 90) / 180) * 100);
    return A(`${sheet(x.t('bp.chrono.k'))}${title(x.t('bp.chrono.l1'), x.t('bp.chrono.' + kind))}`)
      + V(`<div class="bp-sunpath">${protractor(x, angle)}<p class="ro" data-ro="${pct}">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p></div>`)
      + B(`<div class="bp-marks fi" style="--i:6"><p><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></p><p><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></p></div>`);
  },

  net: (x) => A(`${sheet(x.t('bp.net.k'))}${title(x.t('bp.net.l1'), x.t('bp.net.l2'))}`)
    + V(assembly(x))
    + B(`${partsList(x)}<p class="bp-foot fi" style="--i:9">${esc(x.t('bp.net.bolts'))}</p>`),

  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0; const r = x.s['collab.reviewsReceived'] ?? 0; const gave = g >= r;
    const open = dd(x, 'reviews'); const tag = open ? 'button' : 'div'; const attrs = open ? ` type="button"${open}` : '';
    const load = (v: number, key: string) => `<${tag}${attrs} class="ld"><b data-count="${v}">${x.n(v)}</b><span>${esc(x.t(key))}</span></${tag}>`;
    return A(`${sheet(x.t('bp.reviews.k'))}${title(x.t(gave ? 's.reviews.more1' : 's.reviews.less1'), x.t(gave ? 's.reviews.more2' : 's.reviews.less2'))}`)
      + V(`<div class="bp-statics"><div class="loads" data-rove>${load(g, 's.reviews.given')}${load(r, 's.reviews.received')}</div>${beam(x, g, r)}</div>`)
      + B(x.s['collab.avgFirstReviewHours'] !== null ? `<p class="bp-notes fi" style="--i:8"><span>${esc(x.t('s.reviews.first'))} ${esc(x.t('u.hours', { v: x.d(x.s['collab.avgFirstReviewHours'] as number) }))}</span></p>` : '');
  },

  pipes: (x) => {
    const pct = x.s['delivery.successPct'] as number; const total = x.s['delivery.pipelines'] as number; const fixed = x.s['delivery.fixed'];
    const text = esc(x.t('s.pipes.total', { n: total }));
    return A(`${sheet(x.t('bp.pipes.k'))}<p class="bp-reading"><b class="huge" data-count="${Math.round(pct)}" data-suf=" %">${Math.round(pct)} %</b></p><h4 class="say bp-h sm">${rv(esc(x.t('s.pipes.say')), 1)}</h4>`)
      + V(vessel(Math.max(0, Math.min(100, pct))))
      + B(`<p class="bp-notes fi" style="--i:8">${viewFor(x, 'pipes') ? `<button type="button" class="dtl" data-d="pipes"><span>${text}</span></button>` : `<span>${text}</span>`}${fixed ? `<span>${esc(x.t('s.pipes.fixed', { n: fixed }))}</span>` : ''}</p>`);
  },

  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const half = (key: string) => esc(x.t(g.until ? `s.growth.p${key}` : `s.growth.h${key}`));
    const row = (id: string, name: string, a: number | null, b: number | null, unit: string, i: number) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1); const delta = a ? Math.round(((b - a) / a) * 100) : 0;
      const change = delta === 0 ? x.t('jx.same') : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} %`;
      return `<li style="--i:${i}"><button type="button" class="rev-row" data-d="growth:${id}" aria-label="${esc(`${name} · ${change}`)}"><span class="name">${esc(name)}</span><span class="delta">${delta === 0 ? '' : `<i class="${delta > 0 ? 'rise' : 'fall'}" aria-hidden="true"></i>`}${esc(change)}</span><span class="bar was"><em>A · ${half('1')}</em><span class="t"><i style="--w:${fx((a / max) * 100)}%"></i></span><b>${x.n(a)}${esc(unit)}</b></span><span class="bar now"><em>B · ${half('2')}</em><span class="t"><i style="--w:${fx((b / max) * 100)}%"></i></span><b>${x.n(b)}${esc(unit)}</b></span></button></li>`;
    };
    return A(`${sheet(x.t('bp.growth.k'))}${title(x.t('bp.growth.l1'), x.t('bp.growth.l2'))}`)
      + V(`<ul class="bp-revs" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', 0)}${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', 1)}${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', 2)}</ul>`)
      + B(g.until ? `<p class="bp-foot fi" style="--i:8">${esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) }))}</p>` : '');
  },

  badges: (x) => {
    const { earned, locked, cells } = badgeCells(x); const n = cells.length;
    const size = n <= 9 ? 's' : n <= 12 ? 'm' : n <= 24 ? 'l' : 'xl';
    return A(`${sheet(x.t('bp.badges.k'))}${title(x.t('bp.badges.l1'), x.t(earned ? 'bp.badges.l2_n' : 'bp.badges.l2_0', { n: earned }))}`)
      + V(`<div class="bp-parts" data-rove data-size="${size}">${cells.join('')}</div>`)
      + B(`<p class="bp-foot fi" style="--i:9">${esc(locked ? x.t('s.badges.grey') : x.t('s.badges.all'))}</p>`);
  },

  print: (x) => A(`${sheet(x.t('bp.print.k'))}${title(x.t(x.s['volume.commits'] === 1 ? 'bp.print.l1_one' : 'bp.print.l1_other', { n: x.n(x.s['volume.commits']) }), x.t('bp.print.l2'))}`)
    + V(survey(x))
    + B(`<p class="bp-notes fi" style="--i:7"><span>${esc(x.t('bp.print.x'))} →</span><span>${esc(x.t('bp.print.y'))} ↑</span></p>`),

  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    const name = label(x, 'archetype.' + a.id, a.id);
    return A(`${sheet(x.t('bp.archetype.k'))}<p class="bp-you fi" style="--i:1">${esc(x.t('bp.archetype.you'))}</p><h4 class="say bp-h name">${rv(`<b>${esc(name)}</b>`, 1)}</h4>${x.b.profile.modifier ? `<p class="bp-mod">${rv(esc(label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier)), 2)}</p>` : ''}`)
      + V(`<div class="bp-front"><button type="button" class="fig" aria-label="${esc(name)}"><i class="guides" aria-hidden="true"></i>${figureSvg(a.id, a.emblem)}</button></div>`)
      + B(`<div class="bp-dims" data-rove>${traits(x.s).map(([id, v], i) => `<button type="button" class="trait" style="--w:${v}%;--i:${i}" data-d="trait:${id}"><span>${esc(x.t('trait.' + id))}</span><b>${v}</b><span class="t" aria-hidden="true"><i></i></span></button>`).join('')}</div>`);
  },

  share: (x) => {
    const name = archetypeName(x);
    return `<canvas class="conf" aria-hidden="true"></canvas>`
      + A(`${sheet(x.t('bp.share.k'))}${title(x.t('bp.share.l1'), x.t('bp.share.l2'))}`)
      + V(`<div class="bp-record"><dl><div class="wide"><dt>${esc(x.t('bp.share.project'))}</dt><dd>Wrapped ${esc(x.b.period.label)}</dd></div><div class="wide"><dt>${esc(x.t('bp.share.by'))}</dt><dd>${esc(x.name)}</dd></div><div class="num"><dt>${esc(x.t('s.share.commits'))}</dt><dd>${x.n(x.s['volume.commits'])}</dd></div><div class="num"><dt>${esc(x.t('s.share.days'))}</dt><dd>${x.n(x.s['volume.activeDays'])}</dd></div>${name ? `<div class="wide arch"><dt>${esc(x.t('s.share.arch'))}</dt><dd>${esc(name)}</dd></div>` : ''}</dl><p class="stamp" aria-hidden="true"><span>${esc(x.t('bp.share.stamp'))}</span></p></div>`);
  },
};
export default screens;

