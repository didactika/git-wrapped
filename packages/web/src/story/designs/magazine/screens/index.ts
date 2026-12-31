/**
 * The year as an issue of a magazine: a cover, an editorial, the figures, a day in the life, the features, the people, the
 * profile and the back cover. Paper, serif, columns, fine rules and drawings.
 */
import type { DesignModule } from '../../designs.types';
import { open, words } from './front';
import { commits, calendar, streak, lines } from './figures';
import { clock, chrono } from './day';
import { biggest, languages, repos, pipes } from './features';
import { net, reviews } from './people';
import { growth, badges, print, archetype, share } from './profile';

const screens: DesignModule['screens'] = {
  open,
  words,
  commits,
  calendar,
  streak,
  lines,
  clock,
  chrono,
  biggest,
  languages,
  repos,
  pipes,
  net,
  reviews,
  growth,
  badges,
  print,
  archetype,
  share,
};
export default screens;
