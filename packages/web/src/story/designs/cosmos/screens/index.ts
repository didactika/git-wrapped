/**
 * An engraved atlas of the sky: every screen is a numbered plate with its own instrument (an almanac wheel, an orbit, a
 * constellation, a balance, a catalogue, an all-sky chart…), drawn with fine lines and read through numbered legends.
 */
import type { DesignModule } from '../../designs.types';
import { firmamentScreens } from './firmament';
import { hoursScreens } from './hours';
import { workScreens } from './work';
import { companyScreens } from './company';
import { chartScreens } from './chart';

const screens: DesignModule['screens'] = {
  ...firmamentScreens,
  ...hoursScreens,
  ...workScreens,
  ...companyScreens,
  ...chartScreens,
};
export default screens;
