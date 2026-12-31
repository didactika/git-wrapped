/** Vinyl: the year as a record and its world. Every screen is an object of that world, drawn its own way. */
import type { DesignModule } from '../../designs.types';
import { open, languages, repos, words } from './side';
import { calendar, streak, clock, chrono } from './groove';
import { commits, lines, biggest, pipes } from './studio';
import { net, reviews, growth } from './band';
import { badges, print, archetype, share } from './back';

const screens: DesignModule['screens'] = {
  open,
  commits,
  lines,
  calendar,
  streak,
  biggest,
  clock,
  chrono,
  words,
  languages,
  repos,
  pipes,
  net,
  reviews,
  growth,
  archetype,
  badges,
  print,
  share,
};
export default screens;
