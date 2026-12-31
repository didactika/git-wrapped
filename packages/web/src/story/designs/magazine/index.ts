import type { DesignModule } from '../designs.types';
import type { CoreScreenId, SlideColors } from '../../screens';
import screens from './screens';
import es from './texts/es.json';
import en from './texts/en.json';
import './styles/index.css';
import music from './music';

/** Two paper stocks: the white of the pages and the cream of the sections that open a new subject. */
const PAPER: SlideColors = ['white', 'ink', 'blue', 'violet'];
const CREAM: SlideColors = ['lemon', 'ink', 'blue', 'violet'];

const cream: CoreScreenId[] = ['words', 'calendar', 'clock', 'languages', 'net', 'growth', 'print', 'share'];
const white: CoreScreenId[] = [
  'open',
  'commits',
  'lines',
  'streak',
  'biggest',
  'chrono',
  'repos',
  'pipes',
  'reviews',
  'archetype',
  'badges',
];

export default {
  music,
  screens,
  texts: { es, en },
  grounds: Object.fromEntries([...white.map((id) => [id, PAPER]), ...cream.map((id) => [id, CREAM])]),
  background: () => '<i class="mz-top"></i><i class="mz-bottom"></i>',
  acts: [
    { act: 'cover', screens: ['open'] },
    { act: 'editorial', screens: ['words'] },
    { act: 'figures', screens: ['commits', 'calendar', 'streak', 'lines'] },
    { act: 'day', screens: ['clock', 'chrono'] },
    { act: 'features', screens: ['biggest', 'languages', 'repos', 'pipes'] },
    { act: 'people', screens: ['net', 'reviews'] },
    { act: 'profile', screens: ['growth', 'badges', 'print', 'archetype'] },
    { act: 'back', screens: ['share'] },
  ],
} satisfies DesignModule;
