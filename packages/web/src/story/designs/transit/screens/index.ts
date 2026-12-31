/** Transit: every screen is a piece of a transport network (map, departure board, ticket, timetable, platform sign). */
import type { DesignModule } from '../../designs.types';
import { departureScreens } from './departure';
import { serviceScreens } from './service';
import { worksScreens } from './works';
import { interchangeScreens } from './interchange';
import { terminusScreens } from './terminus';

const screens: DesignModule['screens'] = {
  ...departureScreens,
  ...serviceScreens,
  ...worksScreens,
  ...interchangeScreens,
  ...terminusScreens,
};
export default screens;
