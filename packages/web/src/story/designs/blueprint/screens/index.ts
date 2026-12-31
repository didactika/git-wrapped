/** Every screen as a drawing: plans, elevations, sections, axonometrics and assemblies. */
import type { DesignModule } from '../../designs.types';
import { surveyScreens } from './survey';
import { siteScreens } from './site';
import { scheduleScreens } from './schedule';
import { assemblyScreens } from './assembly';
import { handoverScreens } from './handover';

const screens: DesignModule['screens'] = {
  ...surveyScreens,
  ...siteScreens,
  ...scheduleScreens,
  ...assemblyScreens,
  ...handoverScreens,
};
export default screens;
