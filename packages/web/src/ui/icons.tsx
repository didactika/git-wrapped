import { PLATFORMS, isPlatformId } from '@git-wrapped/core';
/** Line icons on a 24 px grid. They take the colour of the text (currentColor), so they follow the theme. */
const P: Record<string, string> = {
  github:
    'M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21',
  gitlab:
    'm22 13.3-1.2-3.8-2.4-7.2a.5.5 0 0 0-1 0l-2.3 7.2H8.9L6.6 2.3a.5.5 0 0 0-1 0L3.2 9.5 2 13.3a1 1 0 0 0 .4 1.1L12 21.4l9.6-7a1 1 0 0 0 .4-1.1z',
  gitea: 'M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5v2M12 3.5v2',
  forgejo:
    'M7 6v10M7 6a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 7 6zm0 14.2a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM17 9.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM17 9.5c0 4-5 3-10 6.5',
  codeberg: 'M2.5 20 12 4l9.5 16zM8.5 20 12 14l3.5 6',
  bitbucket: 'M4 4h16l-2.2 15.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8zM9 9.5h6l-.8 5H9.8z',
  'azure-devops': 'M3 9l7-5v3.5l9 1V18l-9 2.5-7-3.5zM10 7.5v10',
  azuredevops: 'M3 9l7-5v3.5l9 1V18l-9 2.5-7-3.5zM10 7.5v10',
  gogs: 'M18 8a7.5 7.5 0 1 0 1.5 5H13',
  sourcehut: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14z',
  gerrit: 'M4 4h16v16H4zM8 9h4M10 7v4M13 15h3',
  git: 'M6 3v12M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  shield: 'M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6zM9 12l2 2 4-4',
  play: 'M7 4.5v15l12-7.5z',
  refresh: 'M20 11a8 8 0 0 0-14.5-4.5L3 9m0-5v5h5M4 13a8 8 0 0 0 14.5 4.5L21 15m0 5v-5h-5',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 9v4m0 4h.01M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16v-4m0-4h.01',
  lock: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5z',
  link: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
  dashboard: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  sliders: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  award: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.2 13.9L7 22l5-3 5 3-1.2-8.1',
  upload: 'M12 16V4m0 0l-4 4m4-4l4 4M4 17v3h16v-3',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  shrink: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  keyboard: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  calendar: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  flame: 'M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  users:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  menu: 'M4 6h16M4 12h16M4 18h16',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  download: 'M12 4v12m0 0l-4-4m4 4l4-4M4 20h16',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  grip: 'M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01',
  merge:
    'M8 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 22a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM16 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 6v12M16 12c0 3-3 3-8 5',
  pr: 'M6 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 8v8M18 16V9a3 3 0 0 0-3-3h-3m0 0l2-2m-2 2l2 2',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  activity: 'M3 12h4l3 8 4-16 3 8h4',
  pause: 'M9 5v14M15 5v14',
  commit: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 12h6M16 12h6',
  exclude: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM16 11h6',
  panel: 'M3 4h18v16H3zM9 4v16',
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0',
  sort: 'M8 9l4-4 4 4M8 15l4 4 4-4',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  copy: 'M9 9h11v11H9zM5 15V4h11',
  save: 'M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  chevron: 'M6 9l6 6 6-6',
  paste: 'M9 4h6v3H9zM9 5.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1h-3',
  arrow: 'M5 12h14M13 6l6 6-6 6',
};
export type IconName = keyof typeof P;

/** The icon of a platform of the catalogue; the neutral git one for anything that has no icon here. Nothing is loaded from outside. */
export function platformIcon(platform: string): IconName {
  const name = isPlatformId(platform) ? PLATFORMS[platform].icon : 'git';
  return Object.hasOwn(P, name) ? name : 'git';
}

export function Icon({ name, size = 18, class: cls }: { name: IconName; size?: number; class?: string }) {
  return (
    <svg
      class={`icon${cls ? ' ' + cls : ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={P[name] ?? P.info} />
    </svg>
  );
}

/** Draws one of the badge icons of the story (a few basic shapes) without writing markup: each shape becomes an element. */
export function BadgeIcon({ shapes, size = 30 }: { shapes: string; size?: number }) {
  const els = [...shapes.matchAll(/<(path|circle|rect|line|ellipse|polyline|polygon)\s+([^>]*?)\/?>/g)].map((m, i) => {
    const attrs: Record<string, string> = {};
    for (const a of (m[2] as string).matchAll(/([\w-]+)="([^"]*)"/g)) attrs[a[1] as string] = a[2] as string;
    const Tag = m[1] as 'path' | 'circle' | 'rect' | 'line' | 'ellipse' | 'polyline' | 'polygon';
    return <Tag key={i} {...attrs} />;
  });
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {els}
    </svg>
  );
}
