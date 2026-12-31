/** Drawings for this act. Firmament: sphere, wheel, orbit and constellation. */
import { esc, hashStr, rng } from '../../../shared/util';
import { addDays, dayLabel, monthName, periodMonths, streakDots } from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';
import { circle, f, line, polar, star, svg, text, ticks } from './kit';
import { total, spot } from './common';

/** An armillary sphere: graduated rim, meridians and the band of the ecliptic. */
export function armillary(x: Ctx): string {
  const c = 100;
  let inner = '';
  for (const rx of [18, 40, 60]) inner += `<ellipse class="cos-ln" cx="${c}" cy="${c}" rx="${rx}" ry="72"/>`;
  for (const ry of [16, 40, 62]) inner += `<ellipse class="cos-ln faint" cx="${c}" cy="${c}" rx="72" ry="${ry}"/>`;
  const r = rng(hashStr(x.b.person.id));
  let stars = '';
  for (let i = 0; i < 46; i++) {
    const [px, py] = polar(c, c, 6 + Math.sqrt(r()) * 63, r() * 360);
    const size = r();
    stars +=
      size > 0.86
        ? star(px, py, 3.6, 'cos-dot cos-tw', 4, 0.26, ` style="--i:${i % 9}"`)
        : circle(px, py, 0.45 + size * 0.7, 'cos-dot');
  }
  return svg(
    '0 0 200 200',
    `<g class="cos-turn" style="--d:80s">${circle(c, c, 96, 'cos-ln')}${circle(c, c, 88, 'cos-ln')}${ticks(c, c, 88, 360 / 3, 2.4, 10)}</g>` +
      circle(c, c, 72, 'cos-ln bold') +
      inner +
      `<g transform="rotate(-23.4 100 100)"><ellipse class="cos-ln hi" cx="${c}" cy="${c}" rx="84" ry="22"/><ellipse class="cos-ln hi" cx="${c}" cy="${c}" rx="84" ry="27"/><path class="cos-tick hi" d="${Array.from(
        { length: 36 },
        (_, i) => {
          const a = (i * Math.PI) / 18;
          return `M${f(c + 84 * Math.cos(a))} ${f(c + 22 * Math.sin(a))}L${f(c + 84 * Math.cos(a))} ${f(c + 27 * Math.sin(a))}`;
        },
      ).join('')}"/></g>` +
      stars +
      line(c, 1, c, 28, 'cos-ln bold') +
      line(c, 172, c, 199, 'cos-ln bold') +
      circle(c, 24, 2.4, 'cos-knock') +
      circle(c, 176, 2.4, 'cos-knock'),
    'cos-armil',
  );
}

/** The year as a wheel: one orbit a weekday, one step of angle a week, every day a star of the size of its commits. */
export function wheel(x: Ctx): string {
  const { s, locale } = x;
  const days = s['calendar.days'];
  const bz = s['calendar.busiest'];
  const months = periodMonths(x.b);
  const first = `${months[0]}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const max = Math.max(1, ...Object.values(days));
  const length = months.reduce((t, m) => {
    const [y, mm] = m.split('-').map(Number) as [number, number];
    return t + new Date(Date.UTC(y, mm, 0)).getUTCDate();
  }, 0);
  const weeks = Math.ceil((length + lead) / 7);
  const GAP = 18;
  const step = (360 - GAP) / weeks;
  const angle = (i: number) => GAP / 2 + (Math.floor((i + lead) / 7) + 0.5) * step;
  const c = 100;
  const ring = (wd: number) => 39 + wd * 6.5;
  let orbits = '';
  for (let w = 0; w < 7; w++) orbits += circle(c, c, ring(w), 'cos-ln faint');
  let marks = '';
  let labels = '';
  let dots = '';
  let i = 0;
  const initials = Array.from({ length: 7 }, (_, w) =>
    new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + w))),
  );
  initials.forEach((l, w) => {
    marks += text(c, c - ring(w) + 1.7, l, 'cos-wd');
  });
  for (const ym of months) {
    const [y, m] = ym.split('-').map(Number) as [number, number];
    const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const from = angle(i) - step / 2;
    const to = angle(i + n - 1) + step / 2;
    const [ax, ay] = polar(c, c, 82, from);
    const [bx, by] = polar(c, c, 97, from);
    marks += line(ax, ay, bx, by, 'cos-ln');
    const inMonth = total(
      Object.entries(days)
        .filter(([k]) => k.startsWith(ym))
        .map(([, v]) => v),
    );
    const [lx, ly] = polar(c, c, 89.6, (from + to) / 2);
    const body = text(lx, ly + 2, monthName(locale, ym).replace('.', ''), inMonth > 0 ? 'cos-mo' : 'cos-mo off');
    labels +=
      inMonth > 0
        ? spot(
            x,
            `month:${ym}`,
            `${monthName(locale, ym)} · ${x.t('u.commits', { n: inMonth })}`,
            circle(lx, ly, 6.5, 'cos-hit') + body,
          )
        : body;
    for (let k = 1; k <= n; k++, i++) {
      const key = `${ym}-${String(k).padStart(2, '0')}`;
      const v = days[key] ?? 0;
      const wd = (i + lead) % 7;
      const [px, py] = polar(c, c, ring(wd), angle(i));
      if (v <= 0) {
        dots += circle(px, py, 0.34, 'cos-none');
        continue;
      }
      const size = Math.sqrt(v / max);
      const r = 1 + size * 2;
      const mark = size > 0.75 ? star(px, py, r * 1.55, 'cos-dot', 4, 0.36) : circle(px, py, r, 'cos-dot');
      dots += spot(
        x,
        `day:${key}`,
        `${dayLabel(locale, key)} · ${x.t('u.commits', { n: v })}`,
        circle(px, py, 3.2, 'cos-hit') +
          mark +
          (bz?.date === key ? circle(px, py, r + 2.4, 'cos-ln hi bold cos-ping') : ''),
      );
    }
  }
  let rim =
    circle(c, c, 82, 'cos-ln') +
    circle(c, c, 97, 'cos-ln') +
    circle(c, c, 99, 'cos-ln bold') +
    circle(c, c, 33, 'cos-ln') +
    circle(c, c, 31, 'cos-ln faint');
  for (let w = 0; w < weeks; w++) {
    const [ax, ay] = polar(c, c, 80, GAP / 2 + (w + 0.5) * step);
    const [bx, by] = polar(c, c, 82, GAP / 2 + (w + 0.5) * step);
    rim += line(ax, ay, bx, by, 'cos-tick');
  }
  const active = s['volume.activeDays'];
  const mid = `<text class="cos-mid" x="100" y="104">${x.n(active)}</text><text class="cos-midl" x="100" y="115">${esc(x.t(active === 1 ? 'cos.calendar.light1' : 'cos.calendar.light'))}</text>`;
  return svg(
    '0 0 200 200',
    `<g class="cos-rim">${rim}</g>${orbits}${marks}${mid}<g class="cos-rise">${labels}</g><g class="cos-rise" data-rove style="--i:3">${dots}</g>`,
    'cos-wheel',
    ` role="group" aria-label="${esc(x.t('slide.calendar'))}"`,
  );
}

/** The months as places of the Earth on its way round: the bigger the planet, the more commits. */
export function orbit(x: Ctx): { html: string; best: string } {
  const months = periodMonths(x.b);
  const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  const vals = months.map((m) => by.get(m) ?? 0);
  const max = Math.max(1, ...vals);
  const cx = 60;
  const cy = 54;
  const rx = 42;
  const ry = 36;
  let planets = '';
  let labels = '';
  let best = '';
  months.forEach((m, i) => {
    const deg = (i * 360) / months.length;
    const a = ((deg - 90) * Math.PI) / 180;
    const px = cx + rx * Math.cos(a);
    const py = cy + ry * Math.sin(a);
    const v = vals[i]!;
    const r = v > 0 ? 1.4 + Math.sqrt(v / max) * 4.6 : 0.9;
    if (v === max && v > 0 && !best) best = monthName(x.locale, m);
    labels += text(
      cx + (rx + 12.5) * Math.cos(a),
      cy + (ry + 11) * Math.sin(a) + 1.6,
      monthName(x.locale, m).replace('.', ''),
      v > 0 ? 'cos-mo' : 'cos-mo off',
    );
    const body =
      v > 0
        ? circle(px, py, Math.max(r, 5), 'cos-hit') +
          circle(px, py, r, v === max ? 'cos-planet top' : 'cos-planet') +
          `<path class="cos-shade" d="M${f(px)} ${f(py - r)}A${f(r)} ${f(r)} 0 0 1 ${f(px)} ${f(py + r)}A${f(r * 0.45)} ${f(r)} 0 0 0 ${f(px)} ${f(py - r)}Z"/>` +
          (v === max
            ? `<ellipse class="cos-ln hi bold" cx="${f(px)}" cy="${f(py)}" rx="${f(r * 1.6)}" ry="${f(r * 0.5)}" transform="rotate(-18 ${f(px)} ${f(py)})"/>`
            : '')
        : circle(px, py, r, 'cos-none');
    planets += `<g class="cos-pop" style="--i:${i};transform-origin:${f(px)}px ${f(py)}px">${v > 0 ? spot(x, `month:${m}`, `${monthName(x.locale, m)} · ${x.t('u.commits', { n: v })}`, body) : body}</g>`;
  });
  let sun = circle(cx, cy, 9, 'cos-sun') + circle(cx, cy, 11, 'cos-ln hi');
  for (let i = 0; i < 40; i++) {
    const [ax, ay] = polar(cx, cy, 12.4, i * 9);
    const [bx, by] = polar(cx, cy, i % 2 ? 17 : 21, i * 9);
    sun += line(ax, ay, bx, by, 'cos-ln hi');
  }
  const track = `<ellipse class="cos-ln" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/><ellipse class="cos-ln faint" cx="${cx}" cy="${cy}" rx="${rx + 2.5}" ry="${ry + 2.5}"/><ellipse class="cos-ln faint dash" cx="${cx}" cy="${cy}" rx="${rx * 0.66}" ry="${ry * 0.66}"/>`;
  return {
    best,
    html: svg(
      '0 0 120 108',
      `${track}<g class="cos-turn" style="--d:60s;transform-origin:${cx}px ${cy}px">${sun}</g>${labels}<g data-rove>${planets}</g>`,
      '',
      ` role="group" aria-label="${esc(x.t('slide.commits'))}"`,
    ),
  };
}

/** The days of the longest streak joined as a constellation that winds outwards; the last one is the brightest. */
export function constellation(x: Ctx): { html: string; before: number } {
  const n = x.s['streak.longest'];
  const { first, before } = streakDots(n);
  const start = x.s['streak.start'];
  const count = Math.max(1, n - first + 1);
  const r = rng(hashStr(x.b.person.id) + 7);
  let turn = -Math.PI / 2;
  let radius = count > 3 ? 11 : 9;
  const pts = Array.from({ length: count }, (_, i) => {
    if (i) {
      const step = 13.4 / radius;
      turn += step;
      radius += (step * 16) / (2 * Math.PI);
    }
    const wobble = (r() - 0.5) * 4.5 + (i && i === count - 1 ? 3 : 0);
    return [(radius + wobble) * Math.cos(turn), (radius + wobble) * Math.sin(turn), turn] as const;
  });
  let lines = '';
  let stars = '';
  pts.forEach(([px, py, out], i) => {
    const next = pts[i + 1];
    if (next) {
      const dx = next[0] - px;
      const dy = next[1] - py;
      const len = Math.hypot(dx, dy) || 1;
      const gap = 3.4 / len;
      lines += line(
        px + dx * gap,
        py + dy * gap,
        next[0] - dx * gap,
        next[1] - dy * gap,
        'cos-ln bold cos-draw',
        ` style="--i:${i};transform-origin:${f(px)}px ${f(py)}px"`,
      );
    }
    const day = first + i;
    const iso = start ? addDays(start, day - 1) : '';
    const commits = iso ? (x.s['calendar.days'][iso] ?? 0) : 0;
    const last = i === count - 1;
    const big = last ? 5.8 : 2.8 + (commits > 0 ? Math.min(1.8, Math.log2(commits + 1) * 0.4) : 0);
    const off = last ? 11 : 6.6;
    const body =
      circle(px, py, 6, 'cos-hit') +
      (last ? circle(px, py, 7, 'cos-ln hi') : '') +
      star(px, py, big, last ? 'cos-dot hi' : 'cos-dot', last ? 8 : 4, last ? 0.42 : 0.34) +
      text(px + off * Math.cos(out), py + off * Math.sin(out) + 1.5, String(day), 'cos-num');
    stars += `<g class="cos-pop" style="--i:${i};transform-origin:${f(px)}px ${f(py)}px">${commits > 0 ? spot(x, `day:${iso}`, `${dayLabel(x.locale, iso)} · ${x.t('u.commits', { n: commits })}`, body) : body}</g>`;
  });
  // The plate is cut around the figure, never so tight that a lone star fills it.
  const half = Math.max(30, ...pts.map(([px]) => Math.abs(px) + 14));
  const high = Math.max(30, ...pts.map(([, py]) => Math.abs(py) + 14));
  let field = '';
  for (let i = 0; i < 40; i++)
    field += circle((r() - 0.5) * half * 2, (r() - 0.5) * high * 2, 0.28 + r() * 0.3, 'cos-none');
  return {
    before,
    html: svg(
      `${f(-half)} ${f(-high)} ${f(half * 2)} ${f(high * 2)}`,
      `${field}${lines}<g data-rove>${stars}</g>`,
      '',
      ` role="group" aria-label="${esc(x.t('slide.streak'))}"`,
    ),
  };
}
