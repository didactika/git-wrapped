import type { PersonEvents } from './events.types';

export const emptyEvents = (): PersonEvents => ({
  commits: [],
  pulls: [],
  reviews: [],
  issues: [],
  pipelines: [],
  ext: {},
});
