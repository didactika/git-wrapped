/**
 * Own illustrations for the installation steps, drawn with the tokens of the theme (they follow light and dark). They contain no
 * text, so they need no translation: the words are in the page next to each one.
 */
const S = {
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': 2,
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
} as const;

/** The Share glyph of Apple's browsers: a square open at the top with an arrow going up. */
export function ShareGlyph({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" {...S}>
      <path d="M12 15V3m0 0L8 7m4-4 4 4M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1" />
    </svg>
  );
}
export function PlusSquare({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" {...S}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}
export function InstallGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" {...S}>
      <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

/** Step 1: the toolbar of the browser with the Share button circled. */
export function ArtShare() {
  return (
    <svg class="pwa-art" viewBox="0 0 220 132" role="img" aria-hidden="true" focusable="false">
      <rect class="a-page" x="20" y="6" width="180" height="76" rx="12" />
      <rect class="a-line" x="38" y="22" width="92" height="8" rx="4" />
      <rect class="a-line" x="38" y="38" width="144" height="6" rx="3" />
      <rect class="a-line" x="38" y="52" width="120" height="6" rx="3" />
      <rect class="a-bar" x="8" y="86" width="204" height="40" rx="14" />
      <g class="a-ico" {...S}>
        <path d="m40 99-7 7 7 7" />
        <path d="m73 99 7 7-7 7" />
        <path d="M138 98h16a2 2 0 0 1 2 2v14l-10-5-10 5v-14a2 2 0 0 1 2-2z" />
        <rect x="176" y="97" width="16" height="18" rx="3" />
      </g>
      <circle class="a-ring" cx="110" cy="106" r="18" />
      <g class="a-hi" {...S}>
        <path d="M110 112V97m0 0-5 5m5-5 5 5M105 106h-2a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2" />
      </g>
    </svg>
  );
}

/** Step 2: the list of the share sheet with “Add to Home Screen” lit. */
export function ArtAdd() {
  return (
    <svg class="pwa-art" viewBox="0 0 220 132" role="img" aria-hidden="true" focusable="false">
      <rect class="a-bar" x="20" y="6" width="180" height="120" rx="16" />
      <rect class="a-line" x="38" y="22" width="70" height="8" rx="4" />
      <rect class="a-row" x="30" y="40" width="160" height="26" rx="8" />
      <rect class="a-line" x="64" y="50" width="74" height="7" rx="3.5" />
      <rect class="a-line" x="40" y="47" width="14" height="12" rx="3" />
      <rect class="a-pick" x="30" y="72" width="160" height="30" rx="8" />
      <g class="a-hi" {...S}>
        <rect x="40" y="78" width="18" height="18" rx="4.5" />
        <path d="M49 83v8M45 87h8" />
      </g>
      <rect class="a-hi-fill" x="68" y="83" width="82" height="8" rx="4" />
      <rect class="a-row" x="30" y="108" width="160" height="12" rx="6" />
    </svg>
  );
}

/** Step 3: the confirmation with the app icon and the Add button. */
export function ArtConfirm() {
  return (
    <svg class="pwa-art" viewBox="0 0 220 132" role="img" aria-hidden="true" focusable="false">
      <rect class="a-bar" x="20" y="6" width="180" height="120" rx="16" />
      <rect class="a-line" x="40" y="22" width="34" height="8" rx="4" />
      <rect class="a-pill" x="140" y="16" width="44" height="22" rx="11" />
      <rect class="a-pill-ink" x="152" y="24" width="20" height="6" rx="3" />
      <rect class="a-icon" x="40" y="54" width="52" height="52" rx="13" />
      <path class="a-spark" d="M66 66l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" />
      <rect class="a-line" x="106" y="68" width="76" height="9" rx="4.5" />
      <rect class="a-line" x="106" y="86" width="50" height="6" rx="3" />
      <circle class="a-ring" cx="162" cy="27" r="19" />
    </svg>
  );
}
