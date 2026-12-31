import type { DesignModule } from '../designs.types';
import screens from './screens';
import { sky } from './art';
import es from './texts/es.json';
import en from './texts/en.json';
import './styles/index.css';
import music from './music';

const cream: [string, string, string, string] = ['white', 'ink', 'blue', 'violet'];

export default {
  music,
  screens,
  texts: { es, en },
  background: sky,
  grounds: {
    open: ['ink', 'white', 'lemon', 'pink'],
    streak: ['blue', 'white', 'lemon', 'mint'],
    commits: ['ink', 'white', 'lemon', 'mint'],
    calendar: cream,
    repos: ['blue', 'white', 'lemon', 'mint'],
    languages: cream,
    lines: ['violet', 'white', 'lemon', 'mint'],
    words: ['ink', 'white', 'lemon', 'mint'],
    clock: ['ink', 'white', 'lemon', 'mint'],
    chrono: ['violet', 'white', 'lemon', 'pink'],
    biggest: ['ink', 'white', 'lemon', 'pink'],
    pipes: ['violet', 'white', 'lemon', 'mint'],
    net: ['ink', 'white', 'lemon', 'pink'],
    reviews: cream,
    growth: ['blue', 'white', 'lemon', 'mint'],
    badges: cream,
    print: ['blue', 'white', 'lemon', 'mint'],
    archetype: ['ink', 'white', 'lemon', 'pink'],
    share: ['violet', 'white', 'lemon', 'pink'],
  },
  acts: [
    { act: 'start', screens: ['open', 'streak', 'commits', 'calendar'] },
    { act: 'map', screens: ['repos', 'languages', 'lines', 'words'] },
    { act: 'night', screens: ['clock', 'chrono'] },
    { act: 'boss', screens: ['biggest', 'pipes'] },
    { act: 'party', screens: ['net', 'reviews'] },
    { act: 'end', screens: ['growth', 'badges', 'print', 'archetype', 'share'] },
  ],
} satisfies DesignModule;
