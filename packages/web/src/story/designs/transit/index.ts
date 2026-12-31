/** The network: a year as a metropolitan transport system, drawn with its maps, boards, tickets and signs. */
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
  grounds: {
    open: ['blue', 'white', 'lemon', 'mint'],
    repos: ['white', 'ink', 'blue', 'orange'],
    commits: ['ink', 'white', 'lemon', 'orange'],
    languages: ['white', 'ink', 'blue', 'orange'],
    calendar: ['blue', 'white', 'lemon', 'pink'],
    clock: ['lemon', 'ink', 'blue', 'orange'],
    chrono: ['violet', 'white', 'lemon', 'mint'],
    streak: ['white', 'ink', 'blue', 'orange'],
    lines: ['orange', 'ink', 'ink', 'white'],
    biggest: ['ink', 'white', 'lemon', 'mint'],
    pipes: ['blue', 'white', 'mint', 'lemon'],
    words: ['white', 'ink', 'blue', 'orange'],
    reviews: ['lemon', 'ink', 'blue', 'orange'],
    net: ['white', 'ink', 'blue', 'orange'],
    growth: ['violet', 'white', 'lemon', 'mint'],
    print: ['ink', 'white', 'lemon', 'mint'],
    badges: ['white', 'ink', 'blue', 'orange'],
    archetype: ['blue', 'white', 'lemon', 'mint'],
    share: ['lemon', 'ink', 'blue', 'orange'],
  },
  background: () => '',
  acts: [
    { act: 'departure', screens: ['open', 'repos', 'commits', 'languages'] },
    { act: 'service', screens: ['calendar', 'clock', 'chrono', 'streak'] },
    { act: 'works', screens: ['lines', 'biggest', 'pipes', 'words'] },
    { act: 'interchange', screens: ['reviews', 'net'] },
    { act: 'terminus', screens: ['growth', 'print', 'badges', 'archetype', 'share'] },
  ],
} satisfies DesignModule;
