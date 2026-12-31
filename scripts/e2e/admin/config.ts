/** The options of the test of the administration, and its list of problems. */
import fs from 'node:fs';
import { envSplit } from '../../utils/args.ts';
import { problemList } from '../../utils/report.ts';

export const DEMO = process.env.DEMO_BASE || 'http://localhost:8080';
export const REAL = process.env.REAL_BASE || 'http://localhost:8081';
export const OUT = process.env.OUT || 'dist-tmp/shots';
export const ONLY = process.env.ONLY || '';
export const WIDTHS = envSplit('WIDTHS', '1440,1024,768,420,360').map(Number);
export const SCHEMES = envSplit('SCHEMES', 'light,dark');
fs.mkdirSync(OUT, { recursive: true });

export const { problems, bad } = problemList('✗');
export const ok = (what: string): void => console.log(`  ✓ ${what}`);
