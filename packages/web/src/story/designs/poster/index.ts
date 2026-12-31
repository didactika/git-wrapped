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
  // Flat poster grounds: paper, ink and the printing colours.
  grounds: {
    open: ['white', 'ink', 'violet', 'blue'],
    biggest: ['ink', 'white', 'lemon', 'orange'],
    lines: ['white', 'ink', 'violet', 'blue'],
    commits: ['orange', 'ink', 'white', 'ink'],
    calendar: ['white', 'ink', 'violet', 'blue'],
    streak: ['violet', 'white', 'lemon', 'white'],
    clock: ['lemon', 'ink', 'violet', 'blue'],
    chrono: ['white', 'ink', 'blue', 'violet'],
    languages: ['ink', 'white', 'lemon', 'orange'],
    words: ['lemon', 'ink', 'blue', 'violet'],
    repos: ['blue', 'white', 'lemon', 'pink'],
    pipes: ['ink', 'white', 'mint', 'orange'],
    reviews: ['white', 'ink', 'violet', 'blue'],
    net: ['mint', 'ink', 'violet', 'blue'],
    growth: ['pink', 'ink', 'blue', 'violet'],
    print: ['white', 'ink', 'violet', 'blue'],
    badges: ['ink', 'white', 'lemon', 'orange'],
    archetype: ['violet', 'white', 'lemon', 'pink'],
    share: ['orange', 'ink', 'white', 'violet'],
  },
  background: () => '',
  acts: [
    { act: 'cover', screens: ['open', 'biggest'] },
    { act: 'run', screens: ['lines', 'commits', 'calendar', 'streak'] },
    { act: 'hours', screens: ['clock', 'chrono'] },
    { act: 'matter', screens: ['languages', 'words', 'repos', 'pipes'] },
    { act: 'others', screens: ['reviews', 'net'] },
    { act: 'signed', screens: ['growth', 'print', 'badges', 'archetype', 'share'] },
  ],
} satisfies DesignModule;
