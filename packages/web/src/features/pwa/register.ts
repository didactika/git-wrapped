/** Registers the service worker and reports when a new version is waiting. The worker file belongs to the site: it is a script, never inline. */
let waiting: ServiceWorker | null = null;
let wanted = false;

/** The visitor accepted the new version: the waiting worker takes over and the page reloads once. */
export function applyUpdate(): void {
  if (!waiting) return;
  wanted = true;
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

const HOUR = 3_600_000;

export async function registerWorker(onUpdate: (ready: boolean) => void): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return null;
  // A service worker needs a secure origin (https, or localhost while developing).
  if (!window.isSecureContext) return null;
  const sw = navigator.serviceWorker;
  let reloading = false;
  sw.addEventListener('controllerchange', () => {
    // The first install also changes the controller (the worker claims the page): that must not reload. Only a version the visitor accepted does.
    if (!wanted || reloading) return;
    reloading = true;
    location.reload();
  });
  let reg: ServiceWorkerRegistration;
  try {
    reg = await sw.register(new URL('./sw.js', document.baseURI).href);
  } catch {
    return null;
  }
  if (!reg) return null; // a browser that blocks service workers can resolve with nothing instead of refusing
  const flag = (w: ServiceWorker | null) => {
    if (w && sw.controller) {
      waiting = w;
      onUpdate(true);
    }
  };
  // A version is new only where another one was active: a first install is no update. Asked when the install starts, since
  // WebKit can report it as installed after it has already claimed the page, which then looks controlled by an older one.
  if (reg.active) flag(reg.waiting);
  reg.addEventListener('updatefound', () => {
    if (!reg.active) return;
    const next = reg.installing;
    next?.addEventListener('statechange', () => {
      if (next.state === 'installed') flag(next);
    });
  });
  // Look for a new version now and then, and when the app comes back to the front. Nothing reloads by itself.
  let last = Date.now();
  const check = () => {
    if (Date.now() - last > 10 * 60_000) {
      last = Date.now();
      reg.update().catch(() => undefined);
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  window.setInterval(check, HOUR);
  return reg;
}
