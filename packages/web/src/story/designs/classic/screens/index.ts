/** The first design: the screens as the site has always had them. */
import type { DesignModule } from '../../designs.types';
import { yearScreens } from './year';
import { rhythmScreens } from './rhythm';
import { codeScreens } from './code';
import { peopleScreens } from './people';
import { wrapScreens } from './wrap';

const screens: DesignModule['screens'] = {
  ...yearScreens,
  ...rhythmScreens,
  ...codeScreens,
  ...peopleScreens,
  ...wrapScreens,
};
export default screens;
