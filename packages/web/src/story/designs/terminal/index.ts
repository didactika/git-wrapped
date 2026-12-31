import type { DesignModule } from '../designs.types';
import screens from './screens';
import es from './texts/es.json';
import en from './texts/en.json';
import './styles/index.css';
import music from './music';

export default {
  music,
  screens,
  texts: { es, en },
  // Most screens are the dark tube; a few are shown in reverse video or as paper.
  grounds: {
    open: ['ink', 'white', 'lemon', 'mint'],
    clock: ['ink', 'white', 'lemon', 'mint'],
    chrono: ['lemon', 'ink', 'ink', 'blue'],
    calendar: ['blue', 'white', 'lemon', 'mint'],
    streak: ['violet', 'white', 'lemon', 'mint'],
    commits: ['ink', 'white', 'lemon', 'mint'],
    languages: ['blue', 'white', 'lemon', 'mint'],
    repos: ['white', 'ink', 'blue', 'blue'],
    biggest: ['ink', 'white', 'lemon', 'pink'],
    lines: ['ink', 'white', 'lemon', 'pink'],
    words: ['ink', 'white', 'orange', 'mint'],
    pipes: ['ink', 'white', 'mint', 'orange'],
    reviews: ['violet', 'white', 'lemon', 'mint'],
    net: ['ink', 'white', 'lemon', 'mint'],
    growth: ['blue', 'white', 'lemon', 'mint'],
    badges: ['ink', 'white', 'lemon', 'mint'],
    print: ['white', 'ink', 'ink', 'blue'],
    archetype: ['ink', 'white', 'lemon', 'mint'],
    share: ['lemon', 'ink', 'ink', 'blue'],
  },
  background: () => '<i></i>',
  acts: [
    { act: 'boot', screens: ['open', 'clock', 'chrono'] },
    { act: 'log', screens: ['calendar', 'streak', 'commits'] },
    { act: 'source', screens: ['languages', 'repos', 'biggest', 'lines', 'words'] },
    { act: 'net', screens: ['pipes', 'reviews', 'net'] },
    { act: 'end', screens: ['growth', 'badges', 'print', 'archetype', 'share'] },
  ],
} satisfies DesignModule;
