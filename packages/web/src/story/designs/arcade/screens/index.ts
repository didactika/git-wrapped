/** Arcade: the year as a game of blocks. Every screen is a place of that world, drawn on one pixel grid. */
import type { DesignModule } from '../../designs.types';
import { open, streak, commits, calendar } from './start';
import { repos, languages, lines, words } from './map';
import { clock, chrono } from './night';
import { biggest, pipes } from './boss';
import { net, reviews } from './party';
import { growth, badges, print, archetype, share } from './end';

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
