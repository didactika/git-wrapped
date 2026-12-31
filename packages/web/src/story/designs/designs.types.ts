/** What a design is. See README.md in this folder. */
import type { Dict } from '@git-wrapped/core';
import type { Ctx, CoreScreenId, SlideColors } from '../screens';
import type { DesignScore } from '../../audio/design';

export interface Palette {
  blue: string;
  violet: string;
  ink: string;
  orange: string;
  lemon: string;
  mint: string;
  pink: string;
  white: string;
}

/** `design.json`: what the site, the banner and the build need without downloading the design. */
export interface DesignMeta {
  id: string;
  /** The first year that may be dealt it. */
  since: number;
  name: { es: string; en: string };
  palettes: Palette[];
  /** `own`: the design brings it in its `styles/`. The named values are those the shared style sheets draw, used by `classic`. */
  lettering: 'own' | 'solid' | 'outline' | 'serif' | 'mono' | 'stacked' | 'striped' | 'tall';
  background: 'own' | 'glows' | 'stripes' | 'cutouts' | 'dots' | 'rings' | 'bands';
  transition: 'own' | 'circle' | 'slide' | 'rise' | 'diagonal' | 'blinds';
  motion: 'own' | 'up' | 'side' | 'grow' | 'drop' | 'tilt';
  /** A small shape of the design (an SVG path in a 100 × 100 box), drawn by the banner, which has no access to the chunk. */
  mark?: string;
}

/** The chunk of a design, downloaded only when a year wears it. */
export interface DesignModule {
  /** Its own drawing of every screen. */
  screens: Record<CoreScreenId, (x: Ctx) => string>;
  /** Names of the acts and headlines that replace those of the dictionaries, by language. */
  texts: { es: Dict; en: Dict };
  /** The colours of the screens it paints otherwise: ground, text, accent, second accent (names of its palette). */
  grounds?: Partial<Record<CoreScreenId, SlideColors>>;
  /** The markup of its background, inside each screen's `.bgfx`. Without it, three empty \`<i>\` elements. */
  background?: () => string;
  /** Its order: the acts and the screens of each. `open` first, `share` last. An act of its own is named by `act.<act>` in its texts. */
  acts?: { act: number | string; screens: CoreScreenId[] }[];
  /** How its music sounds (`music.ts`). Without it the pieces of `audio/cues.ts` play as they are. */
  music?: DesignScore;
}

/** The look of a year: a design and one of its palettes. */
export interface Look {
  year: number;
  meta: DesignMeta;
  palette: Palette;
}
