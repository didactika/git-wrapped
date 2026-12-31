/** Drawings for this act. The assembly. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { collaborators } from '../../../screens/parts';
import { fx, hatch, svg } from './draw';

/** The assembly pulled apart along one axis: your flange is the datum, and each part stands at its dimensioned distance from
 * it, nearer and with more bolts the more work is shared. */
export function assembly(x: Ctx): string {
  const nodes = collaborators(x);
  const datum = 6;
  let dims = '';
  let parts = '';
  nodes.forEach((n, i) => {
    // Down the sheet, in per cent: the closeness sets the distance, and a part is never drawn over the one before.
    const at = 16 + i * 8.6 + ((1 - n.closeness) / 0.88) * 34;
    const bolts = 1 + Math.round(n.closeness * 5);
    dims += `<span class="dm" style="--i:${i};--at:${fx(at)};height:${fx(at - datum)}%" aria-hidden="true"><i></i><em>${Math.round(at - datum)}</em></span>`;
    parts +=
      `<button type="button" class="pt${i === 0 ? ' pk' : ''}" style="--i:${i};top:${fx(at)}%" data-d="person:${esc(n.login)}" aria-label="${esc(`${n.login} · ${x.t('u.interactions', { n: n.count })}`)}">` +
      `<span class="plate" aria-hidden="true">${'<i></i>'.repeat(bolts)}</span><b title="${esc(n.login)}">${esc(n.login)}</b><em>${x.n(n.count)}</em></button>`;
  });
  return `<div class="bp-explode" data-rove><span class="axis" aria-hidden="true"></span><span class="me">${esc(x.t('s.net.me'))}</span>${dims}${parts}</div>`;
}

/** A beam on its support: the heavier load pulls its end down. */
export function beam(x: Ctx, g: number, r: number): string {
  const tilt = g + r ? (-9 * (g - r)) / Math.max(g, r) : 0;
  const load = (v: number, cx: number, i: number) => {
    const s = 34 + 62 * (Math.max(g, r) ? Math.sqrt(v / Math.max(g, r)) : 0);
    const k = s * 0.28;
    const l = cx - s / 2;
    const t = 128 - s;
    const front = `M${fx(l)} ${fx(t)}h${fx(s)}v${fx(s)}h${fx(-s)}Z`;
    return (
      `<g class="load" style="--i:${i}"><path class="solid" d="${front}"/><path d="${front}" fill="url(#bp-load)"/>` +
      `<path class="solid top" d="M${fx(l)} ${fx(t)}l${fx(k)} ${fx(-k)}h${fx(s)}l${fx(-k)} ${fx(k)}Z"/>` +
      `<path class="solid flank" d="M${fx(l + s)} ${fx(t)}l${fx(k)} ${fx(-k)}v${fx(s)}l${fx(-k)} ${fx(k)}Z"/>` +
      `<path class="arrow" d="M${cx + 8} ${fx(t - k - 34)}v26M${cx + 3} ${fx(t - k - 16)}l5 8 5-8"/></g>`
    );
  };
  return (
    `<svg class="bp-beam" viewBox="0 -36 312 224" aria-hidden="true"><defs>${hatch('bp-load', 7)}</defs><g class="tilt" transform="rotate(${fx(tilt)} 150 136)"><g class="sway"><path class="bar top" d="M10 128l10-8h276l-10 8z"/>` +
    `<path class="bar flank" d="M286 128l10-8v14l-10 8z"/><rect class="bar" x="10" y="128" width="276" height="14"/>` +
    `<path class="thin" d="M10 135H286"/>${load(g, 66, 0)}${load(r, 232, 1)}</g></g><path class="prop" d="M148 143l-24 36h48z"/>` +
    `<path class="ground" d="M104 179H192"/><path class="thin" d="M108 187l8-8M124 187l8-8M140 187l8-8M156 187l8-8M172 187l8-8"/></svg>`
  );
}

/** A tank drawn in axonometry, filled up to the share of pipelines that passed. */
export function vessel(pct: number): string {
  const cx = 100;
  const rx = 56;
  const ry = 24;
  const top = 36;
  const h = 138;
  const bot = top + h;
  const level = bot - (h * pct) / 100;
  const side = (y: number) =>
    `M${cx - rx} ${fx(y)}V${bot}A${rx} ${ry} 0 0 0 ${cx + rx} ${bot}V${fx(y)}A${rx} ${ry} 0 0 1 ${cx - rx} ${fx(y)}Z`;
  const disc = (y: number, cls: string) => `<ellipse class="${cls}" cx="${cx}" cy="${fx(y)}" rx="${rx}" ry="${ry}"/>`;
  let ticks = '';
  for (let i = 0; i <= 10; i++) ticks += `M${cx + rx + 6} ${fx(bot - (h * i) / 10)}h${i % 5 ? 6 : 13}`;
  let legs = '';
  for (const x of [cx - 40, cx + 40]) legs += `M${x} ${bot + 16}v24M${x - 8} ${bot + 40}h16`;
  return svg(
    216,
    232,
    `<defs>${hatch('bp-flow', 8, -45)}</defs><path class="legs" d="${legs}M${cx} ${bot + ry}v22"/><path class="shell" d="${side(top)}"/>${disc(top, 'shell')}
<g class="fill"><path class="water" d="${side(level)}"/><path d="${side(level)}" fill="url(#bp-flow)"/>${disc(level, 'surface')}</g>
<path class="rim" d="M${cx - rx} ${top}V${bot}A${rx} ${ry} 0 0 0 ${cx + rx} ${bot}V${top}"/>${disc(top, 'rim')}
<path class="pipe" d="M0 62H${cx - rx}M0 76H${cx - rx}M${cx + rx} ${bot - 14}H216M${cx + rx} ${bot}H216M${cx} ${top}V6H216"/><path class="valve" d="M10 57l20 24V57l-20 24zM186 ${bot - 19}l20 24v-24l-20 24z"/><path class="thin" d="${ticks}M20 57V42M12 42h16"/>`,
    'bp-vessel',
  );
}
