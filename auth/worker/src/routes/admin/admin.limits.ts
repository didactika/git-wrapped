import { MAX_IMAGES_BYTES } from '../../../../../packages/core/src/images';

export const RECENT_SECONDS = 10 * 60;
export const ADMIN_BODY = 64 * 1024;
/** Saving may also carry own images, in base64, inside the operations of the rules file. Nothing else may weigh more than usual. */
export const SAVE_BODY = ADMIN_BODY + Math.ceil(MAX_IMAGES_BYTES / 3) * 4;
export const bodyLimit = (path: string): number => (path === '/admin/settings' ? SAVE_BODY : ADMIN_BODY);
export const ADMIN_ROUTES: readonly string[] = [
  '/admin/read',
  '/admin/settings',
  '/admin/history',
  '/admin/restore',
  '/admin/credentials',
  '/admin/credentials/save',
  '/admin/credentials/remove',
  '/settings/live',
];
