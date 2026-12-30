/** An engraved atlas of the sky: plates on paper and on deep ink, fine lines, graduated circles and numbered legends. */
import type { DesignModule } from '../types';
import type { SlideColors } from '../../screens';
import screens from './screens';
import { ACTS } from './kit';
import es from './texts.es.json';
import en from './texts.en.json';
import './design.css';

/** A plate printed on paper (ink, red annotations) and one pulled on deep ink (paper lines, gilt annotations). */
const PAPER: SlideColors = ['white', 'ink', 'violet', 'blue'];
const NIGHT: SlideColors = ['ink', 'white', 'lemon', 'mint'];

export default {
  screens,
  texts: { es, en },
  grounds: {
    open: NIGHT, calendar: PAPER, commits: PAPER, streak: NIGHT, clock: PAPER, chrono: NIGHT, lines: PAPER, biggest: NIGHT, words: PAPER, languages: NIGHT,
    repos: PAPER, pipes: PAPER, net: NIGHT, reviews: PAPER, growth: PAPER, badges: PAPER, print: NIGHT, archetype: NIGHT, share: PAPER,
  },
  background: () => '<span class="cos-nl t"></span><span class="cos-nl b"></span><span class="cos-nl l"></span><span class="cos-nl r"></span><span class="cos-frame"></span>',
  acts: ACTS,
} satisfies DesignModule;
