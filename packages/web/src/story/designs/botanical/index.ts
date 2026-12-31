import type { DesignModule } from '../designs.types';
import screens from './screens';
import es from './texts/es.json';
import en from './texts/en.json';
import './styles/index.css';
import music from './music';

/*
 * The year as a herbarium. Deep grounds (leaf, loam, forest) alternate with pale ones (paper, sage, straw, terracotta).
 * The order follows a plant: it sprouts and grows, flowers, is pressed and named, lives in a garden and is harvested.
 */
export default {
  music,
  screens,
  texts: { es, en },
  background: () => '<i class="bo-grain"></i>',
  grounds: {
    open: ['blue', 'white', 'lemon', 'pink'],
    growth: ['violet', 'white', 'lemon', 'mint'],
    commits: ['mint', 'ink', 'blue', 'violet'],
    lines: ['white', 'ink', 'blue', 'violet'],
    calendar: ['ink', 'white', 'lemon', 'pink'],
    streak: ['orange', 'ink', 'blue', 'violet'],
    clock: ['blue', 'white', 'lemon', 'orange'],
    chrono: ['lemon', 'ink', 'blue', 'violet'],
    words: ['mint', 'ink', 'blue', 'violet'],
    languages: ['white', 'ink', 'blue', 'violet'],
    biggest: ['violet', 'white', 'lemon', 'mint'],
    repos: ['pink', 'ink', 'blue', 'violet'],
    net: ['ink', 'white', 'lemon', 'pink'],
    reviews: ['pink', 'ink', 'blue', 'violet'],
    pipes: ['ink', 'white', 'mint', 'orange'],
    print: ['white', 'ink', 'blue', 'violet'],
    badges: ['lemon', 'ink', 'blue', 'violet'],
    archetype: ['blue', 'white', 'lemon', 'pink'],
    share: ['violet', 'white', 'lemon', 'mint'],
  },
  acts: [
    { act: 'bo-sprout', screens: ['open', 'growth', 'commits', 'lines'] },
    { act: 'bo-flower', screens: ['calendar', 'streak', 'clock', 'chrono'] },
    { act: 'bo-press', screens: ['words', 'languages', 'biggest', 'repos'] },
    { act: 'bo-garden', screens: ['net', 'reviews', 'pipes'] },
    { act: 'bo-harvest', screens: ['print', 'badges', 'archetype', 'share'] },
  ],
} satisfies DesignModule;
