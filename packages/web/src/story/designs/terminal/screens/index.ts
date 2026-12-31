/** A year told by a phosphor console: a boot, a log, panes, a tree, a printout and the end of the session. */
import type { DesignModule } from '../../designs.types';
import { bootScreens } from './boot';
import { logScreens } from './log';
import { sourceScreens } from './source';
import { netScreens } from './net';
import { endScreens } from './end';

const screens: DesignModule['screens'] = {
  ...bootScreens,
  ...logScreens,
  ...sourceScreens,
  ...netScreens,
  ...endScreens,
};
export default screens;
