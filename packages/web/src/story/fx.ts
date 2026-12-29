import type { WrappedBundle } from '@git-wrapped/core';
import { hashStr, rng } from './util';

export type Stop = () => void;
export interface FxCtx { el: HTMLElement; b: WrappedBundle; reduce: boolean; locale: string; /** Abre la vista de detalle de una clave (`day:2025-03-04`). */ open: (key: string) => void }

function loop(reduce: boolean, draw: (t: number) => void): Stop {
  let on = true; let id = 0; let start: number | null = null;
  const f = (now: number) => { if (!on) return; if (start === null) start = now; draw((now - start) / 1000); id = requestAnimationFrame(f); };
  if (reduce) draw(99); else id = requestAnimationFrame(f);
  return () => { on = false; cancelAnimationFrame(id); };
}

function fit(cv: HTMLCanvasElement): number {
  const r = cv.getBoundingClientRect(); const d = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.max(2, Math.round(r.width * d)); cv.height = Math.max(2, Math.round(r.height * d)); return d;
}

interface DragHandlers { down?: () => void; move?: (e: PointerEvent, dx: number, dy: number) => void; up?: (e: PointerEvent, moved: number) => void; hover?: (e: PointerEvent) => void }
function drags(el: HTMLElement, h: DragHandlers): void {
  let down = false; let lx = 0; let ly = 0; let moved = 0;
  el.addEventListener('pointerdown', (e) => { down = true; lx = e.clientX; ly = e.clientY; moved = 0; el.setPointerCapture(e.pointerId); h.down?.(); });
  el.addEventListener('pointermove', (e) => { if (down) { const dx = e.clientX - lx; const dy = e.clientY - ly; moved += Math.abs(dx) + Math.abs(dy); lx = e.clientX; ly = e.clientY; h.move?.(e, dx, dy); } else h.hover?.(e); });
  const up = (e: PointerEvent) => { if (!down) return; down = false; h.up?.(e, moved); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

/** El póster: cada commit es un punto. Ángulo = día del periodo, distancia al centro = hora del día. */
export function printFx(x: FxCtx): Stop {
  const cv = x.el.querySelector('canvas.print') as HTMLCanvasElement; const g = cv.getContext('2d') as CanvasRenderingContext2D; const d = fit(cv);
  const s = x.b.stats; const r = rng(hashStr(x.b.person.id));
  const hours = s['rhythm.hours']; const cum: number[] = []; let tot = 0; hours.forEach((v) => { tot += v; cum.push(tot); });
  const startMs = Date.parse(x.b.period.start); const span = Math.max(1, Date.parse(x.b.period.end) - startMs);
  interface P { ang: number; rad: number; sz: number; col: string; day: string }
  const P: P[] = [];
  for (const [day, n] of Object.entries(s['calendar.days'])) {
    const frac = Math.min(1, Math.max(0, (Date.parse(day) - startMs) / span));
    for (let i = 0; i < Math.min(n, 60); i++) {
      const u = r() * (tot || 1); let hr = 0; while (hr < 23 && (cum[hr] as number) < u) hr++;
      const mi = Math.floor(r() * 60);
      P.push({ ang: frac * 6.2832 - 1.5708, rad: 0.2 + 0.74 * ((hr + mi / 60) / 24) + (r() - 0.5) * 0.05, sz: 1.1 + r() * 2.1, col: `hsl(${Math.round(230 - frac * 190)},95%,${(58 + r() * 10).toFixed(0)}%)`, day });
    }
  }
  const w = cv.width; const h = cv.height; const Rr = w * 0.47; let rot = 0; let vr = 0; let drag = false; let hi = -1;
  const pos = (p: P) => { const a = p.ang; return [w / 2 + Math.cos(a) * p.rad * Rr, h / 2 + Math.sin(a) * p.rad * Rr] as const; };
  // Punto más cercano al puntero, si está a tiro: cada punto es un commit de un día real, que abre el detalle de ese día.
  const nearest = (e: PointerEvent): number => {
    // The canvas is turned, and its box with it, but not its centre: the pointer is turned back around that.
    const b = cv.getBoundingClientRect(); const k0 = w / (cv.offsetWidth || w); const mx = (e.clientX - b.left - b.width / 2) * k0; const my = (e.clientY - b.top - b.height / 2) * k0;
    const px = w / 2 + mx * Math.cos(rot) + my * Math.sin(rot); const py = h / 2 - mx * Math.sin(rot) + my * Math.cos(rot); let bd = 1e9; let bi = -1;
    P.forEach((p, k) => { if (k >= shown) return; const o = pos(p); const dd = Math.hypot(o[0] - px, o[1] - py); if (dd < bd) { bd = dd; bi = k; } });
    return bd < 16 * d ? bi : -1;
  };
  let shown = 0; let painted = 0;
  const dot = (k: number) => { const p = P[k] as P; const o = pos(p); g.fillStyle = p.col; g.beginPath(); g.arc(o[0], o[1], p.sz * d * (k === hi ? 2.2 : 1), 0, 6.283); g.fill(); };
  // Adds the dots that have appeared since the last frame; from nothing when the one under the pointer changes.
  const paint = () => {
    if (!painted) {
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = d;
      for (const k of [0.2, 0.46, 0.7, 0.94]) { g.beginPath(); g.arc(w / 2, h / 2, Rr * k, 0, 6.283); g.stroke(); }
    }
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.85;
    for (let k = painted; k < shown; k++) dot(k);
    painted = shown;
  };
  drags(cv, {
    down: () => { drag = true; vr = 0; },
    move: (e, dx, dy) => { const b = cv.getBoundingClientRect(); const mx = e.clientX - b.left - b.width / 2; const my = e.clientY - b.top - b.height / 2; const da = (mx * dy - my * dx) / (mx * mx + my * my + 1); rot += da; vr = da; },
    up: (e, moved) => { drag = false; if (moved < 6) { const k = nearest(e); if (k >= 0) x.open(`day:${(P[k] as P).day}`); } },
    hover: (e) => { const k = nearest(e); if (k !== hi) { hi = k; painted = 0; if (x.reduce) paint(); } cv.style.cursor = hi >= 0 ? 'pointer' : ''; },
  });
  return loop(x.reduce, (t) => {
    shown = Math.min(P.length, Math.floor(Math.min(1, t / 3.8) * P.length));
    if (!drag) { if (!x.reduce) rot += 0.0012; rot += vr; vr *= 0.95; }
    if (painted !== shown) paint();
    cv.style.transform = `rotate(${rot.toFixed(4)}rad)`;
  });
}

export function confettiFx(x: FxCtx): Stop {
  const cv = x.el.querySelector('canvas.conf') as HTMLCanvasElement; const g = cv.getContext('2d') as CanvasRenderingContext2D; fit(cv);
  const r = rng(5); const css = getComputedStyle(cv); const cl = ['--lemon', '--orange', '--mint', '--pink', '--white', '--blue'].map((n) => css.getPropertyValue(n).trim());
  const P = Array.from({ length: 110 }, (_, i) => ({ x: r(), o: r(), v: 0.14 + r() * 0.2, s: 0.012 + r() * 0.016, a: r() * 6.28, w: r() * 3 + 1, c: cl[i % 6] as string }));
  return loop(x.reduce, (t) => {
    g.clearRect(0, 0, cv.width, cv.height);
    for (const p of P) { const y = ((p.o + t * p.v) % 1.2) - 0.1; const px = (p.x + Math.sin(t * p.w + p.a) * 0.03) * cv.width; const py = y * cv.height; const sz = p.s * cv.width; g.save(); g.translate(px, py); g.rotate(t * p.w + p.a); g.fillStyle = p.c; g.fillRect(-sz / 2, -sz / 4, sz, sz / 2); g.restore(); }
  });
}

let three: Promise<typeof import('three')> | null = null;
interface Crystal { rd: import('three').WebGLRenderer; sc: import('three').Scene; cam: import('three').PerspectiveCamera; grp: import('three').Group; inner: import('three').Mesh; mesh: import('three').Mesh; edges: import('three').LineSegments; geos: import('three').BufferGeometry[]; gi: number; ox: number; oy: number; vx: number; vy: number; drag: boolean; boom: number }
const crystals = new WeakMap<HTMLElement, Crystal>();

export function crystalFx(x: FxCtx): Stop {
  const host = x.el.querySelector('.crys') as HTMLElement; let stopped = false; let stopLoop: Stop = () => {};
  three ??= import('three');
  three.then((T) => {
    if (stopped) return;
    try {
      let c = crystals.get(host);
      if (!c) {
        const cv = document.createElement('canvas'); host.appendChild(cv);
        const rd = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); const w = host.clientWidth; const h = host.clientHeight;
        rd.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); rd.setSize(w, h, false);
        const sc = new T.Scene(); const cam = new T.PerspectiveCamera(35, w / h, 0.1, 50); cam.position.set(0, 0, 6.2);
        sc.add(new T.AmbientLight(0xffffff, 0.45));
        const l1 = new T.PointLight(0xff9ad5, 2.4); l1.position.set(-4, 3, 4); sc.add(l1);
        const l2 = new T.PointLight(0x2e3bff, 2.6); l2.position.set(4, -3, 3); sc.add(l2);
        const l3 = new T.PointLight(0xf2e63d, 1.2); l3.position.set(0, 4, -3); sc.add(l3);
        const geos = [new T.IcosahedronGeometry(1.55, 0), new T.OctahedronGeometry(1.8, 0), new T.DodecahedronGeometry(1.45, 0), new T.TorusKnotGeometry(1, 0.34, 90, 12)];
        const mesh = new T.Mesh(geos[0], new T.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.28, flatShading: true }));
        const edges = new T.LineSegments(new T.EdgesGeometry(geos[0]), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
        const grp = new T.Group(); grp.add(mesh); grp.add(edges);
        const inner = new T.Mesh(new T.OctahedronGeometry(0.7, 0), new T.MeshBasicMaterial({ color: 0xff9ad5, wireframe: true })); grp.add(inner); sc.add(grp);
        c = { rd, sc, cam, grp, inner, mesh, edges, geos, gi: 0, ox: 0, oy: 0, vx: 0, vy: 0, drag: false, boom: 0 };
        crystals.set(host, c);
        const cc = c;
        drags(cv, {
          down: () => { cc.drag = true; cc.vx = 0; cc.vy = 0; },
          move: (_e, dx, dy) => { cc.oy += dx * 0.011; cc.ox += dy * 0.011; cc.vy = dx * 0.002; cc.vx = dy * 0.002; },
          up: (_e, moved) => { cc.drag = false; if (moved < 6) { cc.gi = (cc.gi + 1) % cc.geos.length; cc.mesh.geometry = cc.geos[cc.gi] as import('three').BufferGeometry; cc.edges.geometry.dispose(); cc.edges.geometry = new T.EdgesGeometry(cc.geos[cc.gi]); cc.boom = 1; } },
        });
      }
      host.classList.add('gl');
      const cc = c;
      let size = '';
      stopLoop = loop(x.reduce, (t) => {
        // La caja cambia cuando la pantalla se recompone (panel abierto o cerrado): el lienzo y la cámara la siguen.
        const w = host.clientWidth; const h = host.clientHeight;
        if (w > 1 && h > 1 && size !== `${w}x${h}`) { size = `${w}x${h}`; cc.rd.setSize(w, h, false); cc.cam.aspect = w / h; cc.cam.updateProjectionMatrix(); }
        if (!cc.drag) { cc.oy += cc.vy; cc.ox += cc.vx; cc.vy *= 0.95; cc.vx *= 0.95; if (!x.reduce) cc.oy += 0.012; }
        cc.boom *= 0.92; const s = 1 + cc.boom * 0.35; cc.grp.scale.set(s, s, s);
        cc.grp.rotation.y = cc.oy; cc.grp.rotation.x = 0.35 + cc.ox + Math.sin(t * 0.5) * 0.1; cc.inner.rotation.y = -t * 1.1;
        cc.rd.render(cc.sc, cc.cam);
      });
      if (x.reduce) {
        const again = new ResizeObserver(() => { if (stopped || host.clientWidth < 2) return; cc.rd.setSize(host.clientWidth, host.clientHeight, false); cc.cam.aspect = host.clientWidth / host.clientHeight; cc.cam.updateProjectionMatrix(); cc.rd.render(cc.sc, cc.cam); });
        again.observe(host); const stop = stopLoop; stopLoop = () => { again.disconnect(); stop(); };
      }
    } catch { /* sin WebGL se queda el cubo CSS */ }
  });
  return () => { stopped = true; stopLoop(); };
}

/** Imagen del cristal tal como está ahora: el lienzo WebGL no conserva su contenido entre cuadros, así que se dibuja y se lee en el acto. */
export function snapshotCrystal(canvas: HTMLCanvasElement): string | null {
  const host = canvas.closest<HTMLElement>('.crys'); const c = host ? crystals.get(host) : undefined;
  if (!c) return null;
  c.rd.render(c.sc, c.cam);
  return c.rd.domElement.toDataURL('image/png');
}
