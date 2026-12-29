/**
 * @git-wrapped/module-api: everything a module needs to extend git-wrapped.
 *
 *   import { defineModule, esc } from '@git-wrapped/module-api';
 *   export default defineModule({ id: 'my-module', slides: [...], texts: { en: {...} } });
 *
 * A module is compiled by the command line into one script (`modules.js`) that the site loads. A module has no access to
 * tokens or to the storage of the browser: it receives data and returns text.
 */
export * from './types';
export * from './audio';
export * from './detail';
export * from './html';
export * from './format';
export * from './define';
export { validateModule, stylesProblem, FUNCTION_MARK, MODULE_ID, MAX_TEXT, MAX_STYLES } from './validate';
