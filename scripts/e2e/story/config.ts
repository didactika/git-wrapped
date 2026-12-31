/** The command line and the options of the test of the story player. */
import { envList as env } from '../../utils/args.ts';

const [baseArg, out = 'e2e-out'] = process.argv.slice(2);
if (!baseArg) {
  console.error('Usage: node scripts/e2e/story/story.ts <url> [folder]');
  process.exit(2);
}
export const base: string = baseArg;
export { env, out };
export const VIEWPORTS: Record<string, [number, number]> = {
  2560: [2560, 1440],
  1920: [1920, 1080],
  1440: [1440, 900],
  1366: [1366, 768],
  1280: [1280, 720],
  1024: [1024, 768],
  768: [768, 1024],
  420: [420, 880],
  360: [360, 740],
};
/** Computer windows where the stage must use the height, and the share of it that it must take. */
export const PC = [1024, 1280, 1366, 1440, 1920, 2560];
export const STAGE_SHARE = 0.75;
export const vps = env('VP', '1440,1024,768,420,360');
export const schemes = env('SCHEME', 'light,dark');
export const steps = env('STEPS', 'slides,detail,share,touch,resize');
export const only = process.env.SLIDES ? env('SLIDES', '').map(Number) : null;
const [shardArg, shardsArg] = (process.env.SHARD || '1/1').split('/').map(Number);
export const shard = shardArg!;
export const shards = shardsArg!;
export const hash = process.env.HASH ?? '#/demo/person/wrapped/2026';
export const FORMATS: Record<string, [number, number]> = {
  story: [1080, 1920],
  post: [1080, 1350],
  square: [1080, 1080],
};
