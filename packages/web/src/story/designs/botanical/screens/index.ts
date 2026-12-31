/** Every screen as a plate of a herbarium: leaves, branches, seeds, roots and the rings of a trunk. */
import type { DesignModule } from '../../designs.types';
import { sproutScreens } from './sprout';
import { flowerScreens } from './flower';
import { pressScreens } from './press';
import { gardenScreens } from './garden';
import { harvestScreens } from './harvest';

const screens: DesignModule['screens'] = {
  ...sproutScreens,
  ...flowerScreens,
  ...pressScreens,
  ...gardenScreens,
  ...harvestScreens,
};
export default screens;
