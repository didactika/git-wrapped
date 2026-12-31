import type { Page } from '../../utils/playwright.types.ts';

/** One window of the test, with the story open: what every check of it needs. */
export interface View {
  page: Page;
  /** Width and colour scheme, to name what is found. */
  cfg: string;
  /** Folder of its screenshots. */
  dir: string;
  vp: string;
  mobile: boolean;
  /** Landscape composition (tablet and desktop). */
  wide: boolean;
  /** Panels on one side (desktop only). */
  desk: boolean;
  count: number;
  /** Fails with what the page logged since the last time. */
  flush: (where: string) => void;
  current: () => Promise<number>;
  goto: (i: number) => Promise<void>;
}
