import type { DesignModule } from '../designs.types';
import screens from './screens';
import es from './texts/es.json';
import en from './texts/en.json';
import './styles/index.css';

export default {
  screens,
  texts: { es, en },
  grounds: {
    archetype: ['mint', 'ink', 'ink', 'blue'],
    pipes: ['violet', 'white', 'lemon', 'pink'],
    biggest: ['white', 'ink', 'blue', 'violet'],
    chrono: ['pink', 'ink', 'ink', 'blue'],
    print: ['orange', 'ink', 'ink', 'white'],
  },
} satisfies DesignModule;
