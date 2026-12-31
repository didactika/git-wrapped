/**
 * "Poster": Swiss and screen-printed posters. A strict grid, flat blocks of ink, figures so large the sheet crops them,
 * circles cut by an edge and overlapping discs.
 */
import type { DesignModule } from '../../designs.types';
import { coverScreens } from './cover';
import { runScreens } from './run';
import { hoursScreens } from './hours';
import { matterScreens } from './matter';
import { othersScreens } from './others';
import { signedScreens } from './signed';

const screens: DesignModule['screens'] = {
  ...coverScreens,
  ...runScreens,
  ...hoursScreens,
  ...matterScreens,
  ...othersScreens,
  ...signedScreens,
};
export default screens;
