import type { DesignModule } from '../designs.types';
import screens from './screens';
import { bands } from './art/drawings';
import es from './texts/es.json';
import en from './texts/en.json';
import './styles/index.css';
import music from './music';

type Tones = [string, string, string, string];
const cream: Tones = ['white', 'ink', 'blue', 'violet'];
const teal: Tones = ['blue', 'white', 'lemon', 'mint'];
const plum: Tones = ['violet', 'white', 'lemon', 'pink'];
const coffee: Tones = ['ink', 'white', 'lemon', 'orange'];
const mustard: Tones = ['lemon', 'ink', 'blue', 'violet'];
const rust: Tones = ['orange', 'ink', 'ink', 'violet'];

/*
 * The year as a record and its world: sleeve, side A, the groove, the studio, the band and the back cover.
 */
export default {
  music,
  screens,
  texts: { es, en },
  background: bands,
  grounds: {
    open: plum,
    languages: mustard,
    repos: teal,
    words: coffee,
    calendar: cream,
    streak: plum,
    clock: coffee,
    chrono: rust,
    commits: teal,
    lines: cream,
    biggest: plum,
    pipes: coffee,
    net: teal,
    reviews: mustard,
    growth: plum,
    badges: cream,
    print: rust,
    archetype: coffee,
    share: teal,
  },
  acts: [
    { act: 'vn-side', screens: ['open', 'languages', 'repos', 'words'] },
    { act: 'vn-groove', screens: ['calendar', 'streak', 'clock', 'chrono'] },
    { act: 'vn-studio', screens: ['commits', 'lines', 'biggest', 'pipes'] },
    { act: 'vn-band', screens: ['net', 'reviews', 'growth'] },
    { act: 'vn-back', screens: ['badges', 'print', 'archetype', 'share'] },
  ],
} satisfies DesignModule;
