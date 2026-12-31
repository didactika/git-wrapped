import { ICON, h, svgIcon } from '../../shared/sheet';
import type { Block, Row } from '../model';

const CHEVRON = ICON.chevron;
const CHECK = ICON.check;

export function rowsBlock(rows: Row[], host: HTMLElement): void {
  const ul = h('ul', 'dt-rows');
  rows.forEach((r, i) => {
    const li = h('li');
    li.style.setProperty('--i', String(i));
    const row = r.to ? h('button', 'dt-row link') : h('div', 'dt-row');
    if (r.to) {
      (row as HTMLButtonElement).type = 'button';
      row.setAttribute('data-to', r.to);
    }
    if (r.current) {
      row.classList.add('cur');
      row.setAttribute('aria-current', 'true');
    }
    if (r.lead) row.append(h('span', 'dt-lead', r.lead));
    const main = h('span', 'dt-rmain');
    main.append(h('span', 'dt-rl', r.label));
    if (r.sub) main.append(h('small', 'dt-rs', r.sub));
    row.append(main);
    if (r.value) row.append(h('span', 'dt-rv', r.value));
    if (r.to) row.append(svgIcon(CHEVRON));
    if (r.share !== undefined) {
      const tr = h('span', 'dt-track');
      const f = h('i');
      f.style.setProperty('--w', `${Math.max(2, Math.round(r.share * 100))}%`);
      tr.append(f);
      row.append(tr);
    }
    li.append(row);
    ul.append(li);
  });
  host.append(ul);
}

export function chipsBlock(b: Extract<Block, { kind: 'chips' }>, host: HTMLElement): void {
  const box = h('div', 'dt-chips');
  b.chips.forEach((c) => {
    const e = c.to ? h('button', `dt-chip link${c.on ? ' on' : ''}`) : h('span', `dt-chip${c.on ? ' on' : ''}`);
    if (c.to) {
      (e as HTMLButtonElement).type = 'button';
      e.setAttribute('data-to', c.to);
    }
    if (c.on) e.setAttribute('aria-current', 'true');
    e.append(h('span', '', c.label));
    if (c.to) e.append(svgIcon(CHEVRON));
    box.append(e);
  });
  host.append(box);
}

export function progressBlock(b: Extract<Block, { kind: 'progress' }>, host: HTMLElement): void {
  const box = h('div', 'dt-prog');
  const tr = h('div', 'dt-ptrack');
  tr.setAttribute('role', 'progressbar');
  tr.setAttribute('aria-valuemin', '0');
  tr.setAttribute('aria-valuemax', '100');
  tr.setAttribute('aria-valuenow', String(Math.round(b.ratio * 100)));
  tr.setAttribute('aria-label', b.caption);
  const f = h('i');
  f.style.setProperty('--w', `${Math.round(b.ratio * 100)}%`);
  tr.append(f);
  box.append(tr, h('p', 'dt-pcap', b.caption));
  const ul = h('ul', 'dt-parts');
  b.parts.forEach((p) => {
    const li = h('li', p.met ? 'ok' : '');
    li.append(svgIcon(p.met ? CHECK : ''), h('span', 'dt-pl', p.label), h('span', 'dt-pv', `${p.value} · ${p.target}`));
    ul.append(li);
  });
  box.append(ul);
  host.append(box);
}
