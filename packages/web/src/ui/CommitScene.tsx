import { useEffect, useRef, useState } from 'preact/hooks';

/** Monthly commit counts across every year, oldest first. */
export function monthlySeries(years: { monthly: { month: string; commits: number }[] }[]): number[] {
  const seen = new Map<string, number>();
  for (const y of years) for (const m of y.monthly) seen.set(m.month, Math.max(seen.get(m.month) ?? 0, m.commits));
  return [...seen.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map((e) => e[1])
    .slice(-48);
}

/** True when the 3D scene should not run: reduced motion, data saver or a modest device. */
export function modestDevice(): boolean {
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    return !!n.connection?.saveData || (n.deviceMemory ?? 8) <= 2 || (n.hardwareConcurrency ?? 8) <= 2;
  } catch {
    return true;
  }
}

/** The always-present fallback: the same bars drawn as plain SVG with a gentle rise. */
function FallbackBars({ data }: { data: number[] }) {
  const max = Math.max(1, ...data);
  const w = 100 / Math.max(1, data.length);
  return (
    <svg class="scene-fallback" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {data.map((v, i) => (
        <rect
          key={i}
          class="scene-bar"
          x={i * w + w * 0.15}
          width={w * 0.7}
          y={40 - (v / max) * 34 - 2}
          height={(v / max) * 34 + 2}
          rx="0.6"
          style={{ '--i': i }}
        />
      ))}
    </svg>
  );
}

/** A field of bars, one per month, that leans toward the pointer. Three.js loads only when the scene is on screen and the device can afford it. */
export function CommitScene({ data }: { data: number[] }) {
  const host = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = host.current;
    if (!el || modestDevice() || !data.length) return;
    let stop = () => {};
    let dead = false;
    let started = false;
    const io = new IntersectionObserver(
      (e) => {
        if (e[0]?.isIntersecting && !started) {
          started = true;
          void run();
        }
      },
      { threshold: 0.1 },
    );
    io.observe(el);
    async function run() {
      try {
        const T = await import('three');
        if (dead || !el) return;
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
        if (!gl) return;
        const renderer = new T.WebGLRenderer({
          canvas,
          context: gl as WebGL2RenderingContext,
          antialias: true,
          alpha: true,
          powerPreference: 'low-power',
        });
        const scene = new T.Scene();
        const cam = new T.PerspectiveCamera(38, 1, 0.1, 100);
        const css = getComputedStyle(document.documentElement);
        scene.add(new T.AmbientLight(0xffffff, 1.2));
        const sun = new T.DirectionalLight(0xffffff, 2.2);
        sun.position.set(3, 8, 6);
        scene.add(sun);
        const n = data.length;
        const max = Math.max(1, ...data);
        const cols = Math.min(12, n);
        const rows = Math.ceil(n / cols);
        const geo = new T.BoxGeometry(0.62, 1, 0.62);
        geo.translate(0, 0.5, 0);
        const mat = new T.MeshStandardMaterial({ roughness: 0.45, metalness: 0.1 });
        const mesh = new T.InstancedMesh(geo, mat, n);
        const col = new T.Color();
        // The bars run through the support palette (cyan, violet, pink, orange), brighter the more commits the month has.
        const stops = [5, 1, 4, 2].map((k) => new T.Color(css.getPropertyValue('--accent-' + k).trim() || '#6a3df0'));
        for (let i = 0; i < n; i++) {
          const p = n > 1 ? (i / (n - 1)) * (stops.length - 1) : 0;
          const a = Math.min(stops.length - 2, Math.floor(p));
          col.copy(stops[a] as InstanceType<typeof T.Color>).lerp(stops[a + 1] as InstanceType<typeof T.Color>, p - a);
          col.offsetHSL(0, 0, ((data[i] as number) / max - 0.5) * 0.12);
          mesh.setColorAt(i, col);
        }
        const grp = new T.Group();
        grp.add(mesh);
        scene.add(grp);
        const dummy = new T.Object3D();
        let px = 0;
        let py = 0;
        let tx = 0;
        let ty = 0;
        const move = (e: PointerEvent) => {
          const r = el!.getBoundingClientRect();
          tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
          ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
        };
        window.addEventListener('pointermove', move, { passive: true });
        const size = () => {
          const w = el!.clientWidth;
          const h = el!.clientHeight;
          renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
          renderer.setSize(w, h, false);
          cam.aspect = w / h;
          cam.position.set(0, 7.5, 12.5);
          cam.lookAt(0, 0.8, 0);
          cam.updateProjectionMatrix();
        };
        const ro = new ResizeObserver(size);
        ro.observe(el!);
        size();
        el!.appendChild(canvas);
        canvas.className = 'scene-canvas';
        setOn(true);
        let raf = 0;
        let visible = true;
        const t0 = performance.now();
        let last = 0;
        const vis = new IntersectionObserver(
          (e) => {
            visible = !!e[0]?.isIntersecting;
          },
          { threshold: 0 },
        );
        vis.observe(el!);
        const frame = (now: number) => {
          raf = requestAnimationFrame(frame);
          if (!visible || document.hidden || now - last < 28) return; // about 35 frames a second is enough for a background
          last = now;
          const t = (now - t0) / 1000;
          px += (tx - px) * 0.08;
          py += (ty - py) * 0.08;
          grp.rotation.y = -0.45 + px * 0.35 + Math.sin(t * 0.25) * 0.05;
          grp.rotation.x = py * 0.06;
          for (let i = 0; i < n; i++) {
            const cx = (i % cols) - (cols - 1) / 2;
            const cz = Math.floor(i / cols) - (rows - 1) / 2;
            const rise = Math.min(1, t / 1.2 - i * 0.02);
            const near = Math.max(0, 1 - Math.hypot((cx / cols) * 2 - px, (cz / rows) * 2 - py * 0.5) / 0.9);
            const hgt =
              (0.25 + ((data[i] as number) / max) * 4.2) *
              Math.max(0.001, rise) *
              (1 + near * 0.28 + Math.sin(t * 1.4 + i) * 0.02);
            dummy.position.set(cx * 0.95, 0, cz * 0.95);
            dummy.scale.set(1, hgt, 1);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
          }
          mesh.instanceMatrix.needsUpdate = true;
          renderer.render(scene, cam);
        };
        raf = requestAnimationFrame(frame);
        stop = () => {
          cancelAnimationFrame(raf);
          ro.disconnect();
          vis.disconnect();
          window.removeEventListener('pointermove', move);
          geo.dispose();
          mat.dispose();
          mesh.dispose();
          renderer.dispose();
          canvas.remove();
        };
      } catch {
        /* the fallback stays */
      }
    }
    return () => {
      dead = true;
      io.disconnect();
      stop();
      setOn(false);
    };
  }, [data.join()]);
  return (
    <div class="scene" ref={host} data-live={on || undefined} aria-hidden="true">
      <FallbackBars data={data} />
    </div>
  );
}
