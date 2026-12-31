import { useEffect, useRef } from 'preact/hooks';
import { subscribePref } from '../../app/theme';
import { modestDevice } from '../../ui/CommitScene';

/** A slow field of light points that drifts and leans toward the pointer. CSS blobs are always there; the points load only on capable devices. */
export function LoginScene() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el || modestDevice()) return;
    let stop = () => {};
    let dead = false;
    (async () => {
      try {
        const T = await import('three');
        if (dead || !el) return;
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
        if (!gl) return;
        const renderer = new T.WebGLRenderer({
          canvas,
          context: gl as WebGL2RenderingContext,
          alpha: true,
          antialias: false,
          powerPreference: 'low-power',
        });
        const scene = new T.Scene();
        const cam = new T.PerspectiveCamera(55, 1, 0.1, 60);
        cam.position.z = 14;
        const n = 150;
        const pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          pos[i * 3] = (Math.random() - 0.5) * 34;
          pos[i * 3 + 1] = (Math.random() - 0.5) * 20;
          pos[i * 3 + 2] = (Math.random() - 0.5) * 16;
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(pos, 3));
        const col = new Float32Array(n * 3);
        const recolor = () => {
          const cs = getComputedStyle(document.documentElement);
          const pal = [1, 2, 3, 4, 5, 6].map(
            (k) => new T.Color(cs.getPropertyValue('--accent-' + k).trim() || '#6a3df0'),
          );
          for (let i = 0; i < n; i++) {
            const c = pal[i % pal.length] as InstanceType<typeof T.Color>;
            col[i * 3] = c.r;
            col[i * 3 + 1] = c.g;
            col[i * 3 + 2] = c.b;
          }
          geo.setAttribute('color', new T.BufferAttribute(col, 3));
        };
        recolor();
        const unTheme = subscribePref(() => requestAnimationFrame(recolor));
        const dot = document.createElement('canvas');
        dot.width = dot.height = 64;
        const dc = dot.getContext('2d');
        if (dc) {
          const g = dc.createRadialGradient(32, 32, 0, 32, 32, 32);
          g.addColorStop(0, 'rgba(255,255,255,1)');
          g.addColorStop(0.5, 'rgba(255,255,255,.5)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          dc.fillStyle = g;
          dc.fillRect(0, 0, 64, 64);
        }
        const sprite = new T.CanvasTexture(dot);
        const mat = new T.PointsMaterial({
          size: 0.3,
          vertexColors: true,
          map: sprite,
          transparent: true,
          opacity: 0.5,
          sizeAttenuation: true,
          depthWrite: false,
        });
        const pts = new T.Points(geo, mat);
        scene.add(pts);
        let px = 0;
        let py = 0;
        let tx = 0;
        let ty = 0;
        const move = (e: PointerEvent) => {
          tx = (e.clientX / window.innerWidth - 0.5) * 2;
          ty = (e.clientY / window.innerHeight - 0.5) * 2;
        };
        window.addEventListener('pointermove', move, { passive: true });
        const size = () => {
          renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
          renderer.setSize(el.clientWidth, el.clientHeight, false);
          cam.aspect = el.clientWidth / Math.max(1, el.clientHeight);
          cam.updateProjectionMatrix();
        };
        const ro = new ResizeObserver(size);
        ro.observe(el);
        size();
        canvas.className = 'scene-canvas is-in';
        el.appendChild(canvas);
        let raf = 0;
        let last = 0;
        const t0 = performance.now();
        const frame = (now: number) => {
          raf = requestAnimationFrame(frame);
          if (document.hidden || now - last < 30) return;
          last = now;
          px += (tx - px) * 0.05;
          py += (ty - py) * 0.05;
          pts.rotation.y = (now - t0) / 60000 + px * 0.25;
          pts.rotation.x = py * 0.12 + Math.sin((now - t0) / 9000) * 0.05;
          renderer.render(scene, cam);
        };
        raf = requestAnimationFrame(frame);
        stop = () => {
          unTheme();
          cancelAnimationFrame(raf);
          ro.disconnect();
          window.removeEventListener('pointermove', move);
          geo.dispose();
          mat.dispose();
          sprite.dispose();
          renderer.dispose();
          canvas.remove();
        };
      } catch {
        /* the blobs stay */
      }
    })();
    return () => {
      dead = true;
      stop();
    };
  }, []);
  return (
    <div class="login-bg" ref={host} aria-hidden="true">
      <i class="blob b1" />
      <i class="blob b2" />
      <i class="blob b3" />
      <i class="blob b4" />
      <i class="login-grid-dots" />
    </div>
  );
}
