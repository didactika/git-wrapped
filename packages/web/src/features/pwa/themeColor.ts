/**
 * Keeps <meta name="theme-color"> equal to the colour of the top bar, so the status bar of a phone and the title bar of an installed
 * app match the page in light and dark, and inside the story. It reads the colour from the page's own CSS variables, so whatever the
 * theme is (the system's or the one the visitor chose) the bar follows.
 */
export const STORY_COLOR = '#10121c';

export function pickColor(card: string, inStory: boolean): string {
  if (inStory) return STORY_COLOR;
  const c = card.trim();
  return /^#[0-9a-f]{3,8}$/i.test(c) || /^(?:rgb|hsl)a?\(/i.test(c) ? c : '#ffffff';
}

function apply(): void {
  const root = document.documentElement;
  const card = getComputedStyle(root).getPropertyValue('--bs-card-bg');
  // On a phone the story covers the whole screen (the top bar is hidden), so the bar takes the story's dark.
  let phone = false;
  try {
    phone = matchMedia('(max-width: 640px)').matches;
  } catch {
    /* no media queries */
  }
  const color = pickColor(card, root.dataset.view === 'wrapped' && phone);
  // The static tags of the page (one per scheme) are replaced by one that follows the real theme, which may differ from the system's.
  const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
  let meta = metas.find((m) => !m.media);
  for (const m of metas) if (m !== meta) m.remove();
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.append(meta);
  }
  if (meta.content !== color) meta.content = color;
}

let started = false;
export function watchThemeColor(): void {
  if (started || typeof document === 'undefined') return;
  started = true;
  const run = () => requestAnimationFrame(apply);
  new MutationObserver(run).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-view', 'class'],
  });
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', run);
    matchMedia('(max-width: 640px)').addEventListener('change', run);
  } catch {
    /* no media queries */
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true });
  else run();
  window.addEventListener('load', run, { once: true });
}
