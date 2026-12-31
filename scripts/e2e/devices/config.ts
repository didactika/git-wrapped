/** The options of the test of the other engines, its devices and its list of problems. */
import { mkdirSync } from 'node:fs';
import { envList } from '../../utils/args.ts';
import type { ContextOptions } from '../../utils/playwright.types.ts';
import { playwrightFromE2e } from '../../utils/playwright.ts';
import { problemList } from '../../utils/report.ts';

export const DEMO = 'http://localhost:8080';
export const OUT = process.env.OUT || 'dist-tmp/devices';
/** The designs walked: the one of the first years and two that compose their screens in another way. */
export const DESIGNS = envList('DESIGNS', 'classic,magazine,terminal');
mkdirSync(OUT, { recursive: true });

export const { problems, bad } = problemList('✗');
export const note = (what: string): void => console.log(`  · ${what}`);

const pw = playwrightFromE2e();

export interface Device {
  engine: 'webkit' | 'firefox';
  options: ContextOptions;
  /** The scheme of the story; home and the administration are seen in both. */
  scheme: 'light' | 'dark';
}

const apple = (name: string, scheme: Device['scheme']): Device => ({
  engine: 'webkit',
  options: pw.devices[name]!,
  scheme,
});

/** Firefox has no mobile emulation: a phone is its width with a touch screen. */
export const DEVICES: Record<string, Device> = {
  iphone: apple('iPhone 15', 'light'),
  'iphone-landscape': apple('iPhone 15 landscape', 'dark'),
  ipad: apple('iPad (gen 7)', 'light'),
  'ipad-landscape': apple('iPad (gen 7) landscape', 'dark'),
  'firefox-390': {
    engine: 'firefox',
    options: { viewport: { width: 390, height: 844 }, hasTouch: true },
    scheme: 'light',
  },
  'firefox-1440': { engine: 'firefox', options: { viewport: { width: 1440, height: 900 } }, scheme: 'dark' },
};
export const engines = { webkit: pw.webkit, firefox: pw.firefox };
