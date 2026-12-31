import type { WrappedBundle } from '@git-wrapped/core';
import { hashStr, rng } from '../shared/util';

export type Stop = () => void;
export interface FxCtx {
  el: HTMLElement;
  b: WrappedBundle;
  reduce: boolean;
  locale: string;
  /** Opens the detail view of a key (`day:2025-03-04`). */ open: (key: string) => void;
}

function loop(reduce: boolean, draw: (t: number) => void): Stop {
  let on = true;
  let id = 0;
  let start: number | null = null;
  const f = (now: number) => {
    if (!on) return;
    if (start === null) start = now;
    draw((now - start) / 1000);
    id = requestAnimationFrame(f);
  };
  if (reduce) draw(99);
  else id = requestAnimationFrame(f);
  return () => {
    on = false;
    cancelAnimationFrame(id);
  };
}

function fit(cv: HTMLCanvasElement): number {
  const r = cv.getBoundingClientRect();
  const d = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.max(2, Math.round(r.width * d));
  cv.height = Math.max(2, Math.round(r.height * d));
  return d;
}

interface DragHandlers {
  down?: () => void;
  move?: (e: PointerEvent, dx: number, dy: number) => void;
  up?: (e: PointerEvent, moved: number) => void;
  hover?: (e: PointerEvent) => void;
}
function drags(el: HTMLElement, h: DragHandlers): void {
  let down = false;
  let lx = 0;
  let ly = 0;
  let moved = 0;
  el.addEventListener('pointerdown', (e) => {
    down = true;
    lx = e.clientX;
    ly = e.clientY;
    moved = 0;
    el.setPointerCapture(e.pointerId);
    h.down?.();
  });
  el.addEventListener('pointermove', (e) => {
    if (down) {
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      moved += Math.abs(dx) + Math.abs(dy);
      lx = e.clientX;
      ly = e.clientY;
      h.move?.(e, dx, dy);
    } else h.hover?.(e);
  });
  const up = (e: PointerEvent) => {
    if (!down) return;
    down = false;
    h.up?.(e, moved);
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}

/** The poster: every commit is a dot. Angle = day of the period, distance to the centre = hour of the day. */
export function printFx(x: FxCtx): Stop {
  const cv = x.el.querySelector<HTMLCanvasElement>('canvas.print');
  if (!cv) return () => {}; /* a design may draw it without a canvas */
  const g = cv.getContext('2d') as CanvasRenderingContext2D;
  const d = fit(cv);
  const s = x.b.stats;
  const r = rng(hashStr(x.b.person.id));
  const hours = s['rhythm.hours'];
  const cum: number[] = [];
  let tot = 0;
  hours.forEach((v) => {
    tot += v;
    cum.push(tot);
  });
  const startMs = Date.parse(x.b.period.start);
  const span = Math.max(1, Date.parse(x.b.period.end) - startMs);
  interface P {
    ang: number;
    rad: number;
    sz: number;
    col: string;
    day: string;
  }
  const P: P[] = [];
  for (const [day, n] of Object.entries(s['calendar.days'])) {
    const frac = Math.min(1, Math.max(0, (Date.parse(day) - startMs) / span));
    for (let i = 0; i < Math.min(n, 60); i++) {
      const u = r() * (tot || 1);
      let hr = 0;
      while (hr < 23 && (cum[hr] as number) < u) hr++;
      const mi = Math.floor(r() * 60);
      P.push({
        ang: frac * 6.2832 - 1.5708,
        rad: 0.2 + 0.74 * ((hr + mi / 60) / 24) + (r() - 0.5) * 0.05,
        sz: 1.1 + r() * 2.1,
        col: `hsl(${Math.round(230 - frac * 190)},95%,${(58 + r() * 10).toFixed(0)}%)`,
        day,
      });
    }
  }
  const w = cv.width;
  const h = cv.height;
  const Rr = w * 0.47;
  let rot = 0;
  let vr = 0;
  let drag = false;
  let hi = -1;
  const pos = (p: P) => {
    const a = p.ang;
    return [w / 2 + Math.cos(a) * p.rad * Rr, h / 2 + Math.sin(a) * p.rad * Rr] as const;
  };
  // Nearest point to the pointer, if within reach: each point is a commit of a real day, which opens the detail of that day.
  const nearest = (e: PointerEvent): number => {
    // The canvas is turned, and its box with it, but not its centre: the pointer is turned back around that.
    const b = cv.getBoundingClientRect();
    const st = cv.closest<HTMLElement>('.stage');
    const scale = st?.offsetWidth ? st.getBoundingClientRect().width / st.offsetWidth : 1;
    const k0 = w / ((cv.offsetWidth || w) * scale);
    const mx = (e.clientX - b.left - b.width / 2) * k0;
    const my = (e.clientY - b.top - b.height / 2) * k0;
    const px = w / 2 + mx * Math.cos(rot) + my * Math.sin(rot);
    const py = h / 2 - mx * Math.sin(rot) + my * Math.cos(rot);
    let bd = 1e9;
    let bi = -1;
    P.forEach((p, k) => {
      if (k >= shown) return;
      const o = pos(p);
      const dd = Math.hypot(o[0] - px, o[1] - py);
      if (dd < bd) {
        bd = dd;
        bi = k;
      }
    });
    return bd < 16 * d ? bi : -1;
  };
  let shown = 0;
  let painted = 0;
  const dot = (k: number) => {
    const p = P[k] as P;
    const o = pos(p);
    g.fillStyle = p.col;
    g.beginPath();
    g.arc(o[0], o[1], p.sz * d * (k === hi ? 2.2 : 1), 0, 6.283);
    g.fill();
  };
  // Adds the dots that have appeared since the last frame; from nothing when the one under the pointer changes.
  const paint = () => {
    if (!painted) {
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.14)';
      g.lineWidth = d;
      for (const k of [0.2, 0.46, 0.7, 0.94]) {
        g.beginPath();
        g.arc(w / 2, h / 2, Rr * k, 0, 6.283);
        g.stroke();
      }
    }
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.85;
    for (let k = painted; k < shown; k++) dot(k);
    painted = shown;
  };
  drags(cv, {
    down: () => {
      drag = true;
      vr = 0;
    },
    move: (e, dx, dy) => {
      const b = cv.getBoundingClientRect();
      const mx = e.clientX - b.left - b.width / 2;
      const my = e.clientY - b.top - b.height / 2;
      const da = (mx * dy - my * dx) / (mx * mx + my * my + 1);
      rot += da;
      vr = da;
    },
    up: (e, moved) => {
      drag = false;
      if (moved < 6) {
        const k = nearest(e);
        if (k >= 0) x.open(`day:${(P[k] as P).day}`);
      }
    },
    hover: (e) => {
      const k = nearest(e);
      if (k !== hi) {
        hi = k;
        painted = 0;
        if (x.reduce) paint();
      }
      cv.style.cursor = hi >= 0 ? 'pointer' : '';
    },
  });
  return loop(x.reduce, (t) => {
    shown = Math.min(P.length, Math.floor(Math.min(1, t / 3.8) * P.length));
    if (!drag) {
      if (!x.reduce) rot += 0.0012;
      rot += vr;
      vr *= 0.95;
    }
    if (painted !== shown) paint();
    cv.style.transform = `rotate(${rot.toFixed(4)}rad)`;
  });
}

export function confettiFx(x: FxCtx): Stop {
  const cv = x.el.querySelector<HTMLCanvasElement>('canvas.conf');
  if (!cv) return () => {};
  const g = cv.getContext('2d') as CanvasRenderingContext2D;
  fit(cv);
  const r = rng(5);
  const css = getComputedStyle(cv);
  const cl = ['--lemon', '--orange', '--mint', '--pink', '--white', '--blue'].map((n) =>
    css.getPropertyValue(n).trim(),
  );
  const P = Array.from({ length: 110 }, (_, i) => ({
    x: r(),
    o: r(),
    v: 0.14 + r() * 0.2,
    s: 0.012 + r() * 0.016,
    a: r() * 6.28,
    w: r() * 3 + 1,
    c: cl[i % 6] as string,
  }));
  return loop(x.reduce, (t) => {
    g.clearRect(0, 0, cv.width, cv.height);
    for (const p of P) {
      const y = ((p.o + t * p.v) % 1.2) - 0.1;
      const px = (p.x + Math.sin(t * p.w + p.a) * 0.03) * cv.width;
      const py = y * cv.height;
      const sz = p.s * cv.width;
      g.save();
      g.translate(px, py);
      g.rotate(t * p.w + p.a);
      g.fillStyle = p.c;
      g.fillRect(-sz / 2, -sz / 4, sz, sz / 2);
      g.restore();
    }
  });
}

/** The figure of the archetype reacts to a press and stays the one it is. */
export function figureFx(x: FxCtx): Stop {
  const fig = x.el.querySelector<HTMLElement>('.fig');
  if (!fig) return () => {};
  const press = () => {
    fig.classList.remove('boom');
    void fig.offsetWidth;
    fig.classList.add('boom');
  };
  fig.addEventListener('click', press);
  return () => {
    fig.removeEventListener('click', press);
    fig.classList.remove('boom');
  };
}
