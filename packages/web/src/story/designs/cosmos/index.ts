/** An engraved atlas of the sky: plates on paper and on deep ink, fine lines, graduated circles and numbered legends. */
import type { DesignModule } from '../designs.types';
import type { SlideColors } from '../../screens';
import screens from './screens';
import { ACTS } from './art/kit';
import es from './texts/es.json';
import en from './texts/en.json';
import './styles/index.css';
import music from './music';

/** A plate printed on paper (ink, red annotations) and one pulled on deep ink (paper lines, gilt annotations). */
const PAPER: SlideColors = ['white', 'ink', 'violet', 'blue'];
const NIGHT: SlideColors = ['ink', 'white', 'lemon', 'mint'];

export default {
  music,
  screens,
  texts: { es, en },
  grounds: {
    open: NIGHT,
    calendar: PAPER,
    commits: NIGHT,
    streak: NIGHT,
    clock: NIGHT,
    chrono: NIGHT,
    lines: NIGHT,
    biggest: NIGHT,
    words: PAPER,
    languages: NIGHT,
    repos: NIGHT,
    pipes: NIGHT,
    net: NIGHT,
    reviews: NIGHT,
    growth: NIGHT,
    badges: PAPER,
    print: NIGHT,
    archetype: NIGHT,
    share: PAPER,
  },
  background: () =>
    '<span class="cos-nl t"></span><span class="cos-nl b"></span><span class="cos-nl l"></span><span class="cos-nl r"></span><span class="cos-frame"></span>',
  acts: ACTS,
} satisfies DesignModule;
