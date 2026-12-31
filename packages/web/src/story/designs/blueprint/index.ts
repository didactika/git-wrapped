import type { DesignModule } from '../designs.types';
import screens from './screens';
import es from './texts/es.json';
import en from './texts/en.json';
import './styles/index.css';
import music from './music';

/*
 * The year as a set of drawings. Four papers: cyanotype (blue, violet, ink), drafting film (white), engineering pad (mint)
 * and detail paper (lemon). The order goes from the survey to the handover.
 */
export default {
  music,
  screens,
  texts: { es, en },
  background: () => '<i class="bp-grid"></i><i class="bp-frame"></i>',
  grounds: {
    open: ['blue', 'white', 'lemon', 'pink'],
    lines: ['white', 'ink', 'blue', 'ink'],
    commits: ['blue', 'white', 'lemon', 'mint'],
    biggest: ['lemon', 'ink', 'blue', 'ink'],
    languages: ['mint', 'ink', 'blue', 'ink'],
    repos: ['ink', 'white', 'mint', 'orange'],
    words: ['white', 'ink', 'blue', 'ink'],
    calendar: ['mint', 'ink', 'blue', 'ink'],
    streak: ['violet', 'white', 'lemon', 'pink'],
    clock: ['white', 'ink', 'blue', 'ink'],
    chrono: ['ink', 'white', 'lemon', 'mint'],
    net: ['blue', 'white', 'lemon', 'pink'],
    reviews: ['lemon', 'ink', 'blue', 'ink'],
    pipes: ['ink', 'white', 'mint', 'orange'],
    growth: ['white', 'ink', 'blue', 'ink'],
    badges: ['white', 'ink', 'blue', 'ink'],
    print: ['violet', 'white', 'lemon', 'mint'],
    archetype: ['blue', 'white', 'lemon', 'pink'],
    share: ['ink', 'white', 'lemon', 'pink'],
  },
  acts: [
    { act: 'bp-survey', screens: ['open', 'lines', 'commits', 'biggest'] },
    { act: 'bp-site', screens: ['languages', 'repos', 'words'] },
    { act: 'bp-schedule', screens: ['calendar', 'streak', 'clock', 'chrono'] },
    { act: 'bp-assembly', screens: ['net', 'reviews', 'pipes', 'growth'] },
    { act: 'bp-handover', screens: ['badges', 'print', 'archetype', 'share'] },
  ],
} satisfies DesignModule;
