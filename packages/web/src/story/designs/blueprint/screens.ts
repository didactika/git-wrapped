/** Every screen as a drawing: plans, elevations, sections, axonometrics and assemblies. */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../types';
import type { Ctx } from '../../ctx';
import { figureSvg } from '../../figures';
import { esc, hashStr, rng, rv } from '../../util';
import { A, V, B, dd, more, chronoKind, traits, collaborators, badgeCells, addDays, dayLabel, label, monthName, periodMonths, streakDots, viewFor } from '../../screens/parts';
import { cloud, dim, fx, hatch, sheet, svg, title } from './draw';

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
  return `<svg class="bp-iso" viewBox="0 ${fx(y1)} 232 ${fx(30 - y1 + 24)}" aria-hidden="true">${out}</svg>`;
}

/** A section through what was added (above the ground line) and what was taken down (below it). */
function section(x: Ctx): string {
  const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const max = Math.max(1, a, d);
  const hi = Math.max(14, (a / max) * 150); const lo = Math.max(14, (d / max) * 150); const g = 176;
  let body = `<defs>${hatch('bp-new', 7)}${hatch('bp-old', 7, -45)}${hatch('bp-soil', 11, 45)}</defs>`;
  body += `<rect class="soil" x="0" y="${g}" width="300" height="${fx(lo + 10)}" fill="url(#bp-soil)"/>`;
  body += `<g class="gy up"><rect class="new" x="34" y="${fx(g - hi)}" width="112" height="${fx(hi)}"/><rect x="34" y="${fx(g - hi)}" width="112" height="${fx(hi)}" fill="url(#bp-new)"/></g>`;
  body += `<g class="gy down"><rect class="old" x="154" y="${g}" width="112" height="${fx(lo)}" fill="url(#bp-old)"/>${cloud(150, g - 4, 120, lo + 8, 6)}</g>`;
  body += `<path class="ground" d="M0 ${g}H300"/>`;
  body += `<path class="thin" d="M14 ${fx(g - hi)}H34M14 ${g}H34M20 ${fx(g - hi)}V${g}M16 ${fx(g - hi + 4)}l8-8M16 ${g + 4}l8-8M266 ${g}H288M266 ${fx(g + lo)}H288M280 ${g}V${fx(g + lo)}M276 ${g + 4}l8-8M276 ${fx(g + lo + 4)}l8-8"/>`;
  return `<svg class="bp-section" viewBox="0 ${fx(g - hi - 8)} 300 ${fx(hi + lo + 24)}" aria-hidden="true">${body}</svg>`;
}

/** The beam of the biggest commit: an I section in a detail bubble, its two dimensions being what it added and removed. */
function detail(x: Ctx, add: number, del: number): string {
  return svg(200, 200, `<defs>${hatch('bp-big', 7)}</defs><circle class="ring" cx="100" cy="100" r="96"/><circle class="ring2" cx="100" cy="100" r="91"/>
<g class="ibeam"><path class="cut" d="M54 62H134V80H104V136H134V154H54V136H84V80H54Z"/><path d="M54 62H134V80H104V136H134V154H54V136H84V80H54Z" fill="url(#bp-big)"/></g>
<path class="thin" d="M54 44V58M134 44V58M54 50H134M50 54l8-8M130 54l8-8M140 62H156M140 154H156M150 62V154M146 66l8-8M146 158l8-8"/><path class="axis" d="M94 58V176M30 108H148"/>
<text class="v" x="94" y="34">+${esc(x.n(add))}</text><text class="u" x="94" y="43">${esc(x.t('s.lines.added'))}</text>
<g transform="translate(168 108) rotate(-90)"><text class="v" y="0">−${esc(x.n(del))}</text><text class="u" y="10">${esc(x.t('s.lines.deleted'))}</text></g>`, 'bp-detail');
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

/** Where the footprints of up to five buildings go on the plot: x, y, width and depth, in a 200 x 150 plan. */
const PLOTS: [number, number, number, number][] = [[10, 12, 92, 80], [114, 12, 76, 56], [114, 82, 50, 56], [10, 104, 56, 36], [78, 104, 26, 36]];
function sitePlan(x: Ctx, repos: Stats['code.repos']): string {
  const max = Math.max(1, ...repos.map((r) => r.commits));
  let body = `<defs>${hatch('bp-plan', 6)}</defs><path class="street" d="M0 98H200M108 0V150M0 6H200"/>`;
  repos.forEach((r, i) => {
    const [px, py, pw, ph] = PLOTS[i]!; const k = 0.55 + 0.45 * Math.sqrt(r.commits / max);
    const w = pw * k; const h = ph * k; const bx = px + (pw - w) / 2; const by = py + (ph - h) / 2;
    body += `<g class="bld${i === 0 ? ' pk' : ''}" style="--i:${i}" role="button" aria-label="${esc(`${r.name} · ${commits(x, r.commits)}`)}"${dd(x, 'repo:' + r.name)}><rect class="shade" x="${fx(bx + 5)}" y="${fx(by + 5)}" width="${fx(w)}" height="${fx(h)}" fill="url(#bp-plan)"/><rect class="wall" x="${fx(bx)}" y="${fx(by)}" width="${fx(w)}" height="${fx(h)}"/><rect class="inner" x="${fx(bx + 3)}" y="${fx(by + 3)}" width="${fx(w - 6)}" height="${fx(h - 6)}"/><circle cx="${fx(bx + w / 2)}" cy="${fx(by + h / 2)}" r="8"/><text x="${fx(bx + w / 2)}" y="${fx(by + h / 2 + 3.4)}">${i + 1}</text></g>`;
  });
  body += `<g class="north"><circle cx="184" cy="126" r="11"/><path d="M184 112l6 20-6-5-6 5z"/></g>`;
  return svg(200, 150, body, 'bp-plan', 'role="group"');
}

/** The assembly: your plate in the middle, a part per person, tied by a strip with as many bolts as the work in common. */
function assembly(x: Ctx): string {
  const nodes = collaborators(x); const total = nodes.length || 1;
  let ties = ''; let plates = '';
  nodes.forEach((n, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / total + (total === 2 ? Math.PI / 2 : 0);
    const far = 58 - 27 * n.closeness; const r = 4.6 + 4.2 * n.closeness; const me = 10;
    const cx = 60 + far * Math.cos(a); const cy = 60 + far * Math.sin(a);
    const pairs = 1 + Math.round(n.closeness * 2); const half = 2.6 + n.closeness * 1.4;
    const from = me - 1; const to = far - r + 1.5; const len = Math.max(4, to - from);
    let holes = '';
    for (let k = 0; k < pairs; k++) for (const side of [-1, 1]) holes += `<circle cx="${fx(from + (len * (k + 1)) / (pairs + 1))}" cy="${fx(side * half * 0.48)}" r="${fx(Math.min(1.25, len / (pairs + 1) / 2.6))}"/>`;
    ties += `<g class="tie" style="--i:${i}" transform="translate(60 60) rotate(${fx((a * 180) / Math.PI)})"><rect x="${from}" y="${fx(-half)}" width="${fx(len)}" height="${fx(half * 2)}"/>${holes}</g>`;
    const letter = String.fromCharCode(65 + i);
    plates += `<g class="part${i === 0 ? ' pk' : ''}" style="--i:${i}" role="button" aria-label="${esc(`${n.login} · ${x.t('u.interactions', { n: n.count })}`)}"${dd(x, 'person:' + n.login)}><rect x="${fx(cx - r)}" y="${fx(cy - r)}" width="${fx(r * 2)}" height="${fx(r * 2)}" rx="1.4"/><text x="${fx(cx)}" y="${fx(cy + r * 0.34)}" font-size="${fx(r * 0.95)}">${letter}</text></g>`;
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
    const s = 30 + 46 * (Math.max(g, r) ? Math.sqrt(v / Math.max(g, r)) : 0);
    return `<g class="load" style="--i:${i}"><rect x="${fx(cx - s / 2)}" y="${fx(88 - s)}" width="${fx(s)}" height="${fx(s)}" fill="url(#bp-load)"/><rect class="edge" x="${fx(cx - s / 2)}" y="${fx(88 - s)}" width="${fx(s)}" height="${fx(s)}"/><path class="arrow" d="M${cx} ${fx(88 - s - 24)}V${fx(88 - s - 5)}M${cx - 4} ${fx(88 - s - 11)}l4 6 4-6"/></g>`;
  };
  return `<svg class="bp-beam" viewBox="0 -6 300 156" aria-hidden="true"><defs>${hatch('bp-load', 6)}</defs><g class="tilt" transform="rotate(${fx(tilt)} 150 96)"><g class="sway"><rect class="bar" x="12" y="88" width="276" height="14"/><path class="thin" d="M12 95H288"/>${load(g, 62, 0)}${load(r, 238, 1)}</g></g><path class="prop" d="M150 103l-22 30h44z"/><path class="ground" d="M112 133H188"/><path class="thin" d="M116 141l8-8M130 141l8-8M144 141l8-8M158 141l8-8M172 141l8-8"/></svg>`;
}

/** The vessel filled up to the share of pipelines that passed. */
function vessel(pct: number): string {
  const top = 24; const h = 132; const level = top + h - (h * pct) / 100;
  let ticks = ''; for (let i = 0; i <= 10; i++) ticks += `M150 ${fx(top + (h * i) / 10)}h${i % 5 ? 5 : 10}`;
  return svg(220, 180, `<defs>${hatch('bp-flow', 8, -45)}<clipPath id="bp-tank"><rect x="62" y="${top}" width="80" height="${h}" rx="24"/></clipPath></defs>
<g clip-path="url(#bp-tank)"><g class="fill"><rect class="water" x="62" y="${fx(level)}" width="80" height="${fx(top + h - level)}"/><rect x="62" y="${fx(level)}" width="80" height="${fx(top + h - level)}" fill="url(#bp-flow)"/><path class="level" d="M62 ${fx(level)}H142"/></g></g>
<rect class="tank" x="62" y="${top}" width="80" height="${h}" rx="24"/><path class="pipe" d="M0 46H62M0 58H62M142 138H220M142 150H220"/><path class="valve" d="M22 42l20 20V42l-20 20zM178 134l20 20v-20l-20 20z"/><path class="thin" d="${ticks}M32 42V28M24 28h16M188 134v-14M180 120h16"/><path class="pipe" d="M102 ${top}V6H220M96 ${top + h}v22"/>`, 'bp-vessel');
}

/** Every commit as a survey mark: the day of the period across, the hour of the day up. */
function survey(x: Ctx): string {
  const s = x.s; const r = rng(hashStr(x.b.person.id)); const hours = s['rhythm.hours']; const tot = hours.reduce((t, v) => t + v, 0) || 1;
  const start = Date.parse(x.b.period.start); const span = Math.max(1, Date.parse(x.b.period.end) - start);
  const W = 252; const H = 200; const L = 22; const T = 8;
  let marks = ''; let count = 0;
  for (const [day, n] of Object.entries(s['calendar.days']).sort(([a], [b]) => a.localeCompare(b))) {
    if (n <= 0) continue;
    const px = L + Math.min(1, Math.max(0, (Date.parse(day) - start) / span)) * W; let d = '';
    for (let i = 0; i < Math.min(n, 60); i++) {
      let u = r() * tot; let h = 0; while (h < 23 && u > (hours[h] as number)) { u -= hours[h] as number; h++; }
      const py = T + H - ((h + r()) / 24) * H;
      d += `M${fx(px - 1.3)} ${fx(py)}h2.6M${fx(px)} ${fx(py - 1.3)}v2.6`; count++;
    }
    marks += `<g class="day" style="--i:${Math.floor((count / Math.max(1, s['volume.commits'])) * 12)}" role="button" aria-label="${esc(`${dayLabel(x.locale, day)} · ${commits(x, n)}`)}"${dd(x, 'day:' + day)}><path class="hit" d="${d}"/><path class="mk" d="${d}"/></g>`;
  }
  let grid = '';
  for (let h = 0; h <= 24; h += 6) { const py = T + H - (h / 24) * H; grid += `<path class="gr" d="M${L} ${fx(py)}H${L + W}"/><text x="${L - 4}" y="${fx(py + 3)}" text-anchor="end">${String(h).padStart(2, '0')}</text>`; }
  const months = periodMonths(x.b);
  months.forEach((ym, i) => {
    const px = L + Math.min(1, Math.max(0, (Date.parse(ym + '-01') - start) / span)) * W;
    grid += `<path class="gr" d="M${fx(px)} ${T}V${T + H + 4}"/>${months.length < 7 || i % 2 === 0 ? `<text x="${fx(px + 2)}" y="${T + H + 12}">${esc(monthName(x.locale, ym).replace('.', ''))}</text>` : ''}`;
  });
  grid += `<rect class="frame" x="${L}" y="${T}" width="${W}" height="${H}"/>`;
  return svg(W + L + 4, H + T + 18, grid + marks, 'bp-survey', `role="group" aria-label="${esc(x.t('bp.print.alt'))}"`);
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
      + V(`<div class="bp-cut"><p class="tag add fi" style="--i:2"><em>${esc(x.t('s.lines.added'))}</em><b class="huge" data-count="${a}" data-pre="+">+${x.n(a)}</b></p>${section(x)}<p class="tag del fi" style="--i:3"><em>${esc(x.t('s.lines.deleted'))}</em><b class="huge" data-count="${d}" data-pre="−">−${x.n(d)}</b></p></div>`)
      + B(`<p class="bp-level fi" style="--i:5"><i aria-hidden="true"></i><span>${esc(x.t('bp.lines.net'))}</span><b>${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b></p>${more(x, 'lines', 7)}`);
  },

  commits: (x) => {
    const months = monthly(x); const max = Math.max(1, ...months.map((m) => m.v)); const n = x.s['volume.commits'];
    const cols = months.map((m, i) => {
      const st = `style="--h:${fx(m.v ? Math.max(5, (m.v / max) * 100) : 0)}%;--i:${i}"`;
      const inner = '<span class="shaft"><i class="cap-s"></i><i class="base"></i></span>';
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
      const st = `style="--h:${fx((v / max) * 100)}%;--i:${i}"`; const flag = i === peak ? `<span class="flag${i > 17 ? ' left' : ''}">${String(i).padStart(2, '0')}:00</span>` : '';
      return v > 0
        ? `<button type="button" class="st${i === peak ? ' pk' : ''}" ${st} data-d="hour:${i}" aria-label="${esc(`${String(i).padStart(2, '0')}:00 · ${commits(x, v)}`)}"><span>${flag}</span></button>`
        : `<i class="st nil" ${st}><span></span></i>`;
    }).join('');
    return A(`${sheet(x.t('bp.clock.k'))}${title(x.t('bp.clock.l1'), x.t('bp.clock.l2', { h: `${peak}:00` }))}`)
      + V(`<div class="bp-terrain"><div class="profile" data-rove>${steps}</div><div class="stations" aria-hidden="true">${[0, 6, 12, 18].map((v) => `<span>${String(v).padStart(2, '0')}</span>`).join('')}<span>24</span></div></div>`)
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
      return `<li style="--i:${i}"><button type="button" class="rev-row" data-d="growth:${id}" aria-label="${esc(`${name} · ${change}`)}"><span class="name">${esc(name)}</span><span class="delta"><i aria-hidden="true"></i>${esc(change)}</span><span class="bar was"><em>A · ${half('1')}</em><span class="t"><i style="--w:${fx((a / max) * 100)}%"></i></span><b>${x.n(a)}${esc(unit)}</b></span><span class="bar now"><em>B · ${half('2')}</em><span class="t"><i style="--w:${fx((b / max) * 100)}%"></i></span><b>${x.n(b)}${esc(unit)}</b></span></button></li>`;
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

