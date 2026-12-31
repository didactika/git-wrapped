import { esc, rv, odo, rng, hashStr, IC, icon } from '@git-wrapped/module-api/html';
import { MORE_ICONS } from '../../features/badges/icons';
export { esc, rv, odo, rng, hashStr, IC, icon };

// The library of badge icons joins the ones a module can name: `icon` draws any of them.
Object.assign(IC, MORE_ICONS);

export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document): T =>
  root.querySelector(sel) as T;
export const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document): T[] =>
  [...root.querySelectorAll(sel)] as T[];

export const PAL: Record<string, string> = {
  blue: '#2E3BFF',
  orange: '#FF5B1F',
  mint: '#2FE0B0',
  pink: '#FF9AD5',
  lemon: '#F2E63D',
  violet: '#6A3DF0',
  cyan: '#19B5D8',
  ink: '#10121C',
  white: '#FFFFFF',
};

/** Emblemas de arquetipos (viewBox 64). */
export const GL: Record<string, string> = {
  scalpel: '<path d="M10 54L48 10l6 6L16 58z"/><path d="M40 20l6 6"/>',
  compass: '<circle cx="32" cy="32" r="22"/><path d="M32 14l6 18-6 18-6-18z"/>',
  cathedral: '<path d="M14 54V30a18 18 0 0 1 36 0v24M22 54V32a10 10 0 0 1 20 0v22M8 54h48"/>',
  garden: '<path d="M32 56V30M32 34C32 22 22 18 12 20c0 12 8 18 20 14M32 30C32 18 42 12 52 14c0 12-8 18-20 16"/>',
  lighthouse: '<path d="M24 56l4-34h8l4 34zM26 22l6-8 6 8M10 20l14 3M54 20l-14 3M8 56h48"/>',
  rosetta: '<path d="M10 12h30v20H24l-8 8v-8h-6zM30 28h24v20h-4v8l-8-8H30z"/>',
  fire: '<path d="M32 8c8 12 16 18 16 30a16 16 0 0 1-32 0c0-8 4-12 8-16 0 6 3 9 6 9-2-8 0-16 2-23z"/>',
  flask: '<path d="M26 8h12M28 8v18L12 52a4 4 0 0 0 4 6h32a4 4 0 0 0 4-6L36 26V8M20 44h24"/>',
  clock: '<circle cx="32" cy="32" r="22"/><path d="M32 18v14l9 6"/>',
  storm: '<path d="M36 6L16 36h14l-4 22 22-32H34z"/>',
  bridge:
    '<path d="M26.7 34.7a13.3 13.3 0 0 0 20.1 1.4l8-8a13.3 13.3 0 0 0-18.9-18.9l-4.6 4.6M37.3 29.3a13.3 13.3 0 0 0-20.1-1.4l-8 8a13.3 13.3 0 0 0 18.9 18.9l4.6-4.6"/>',
  strata: '<path d="M8 54h48M14 44h36M20 34h24M26 24h12M32 14v6"/>',
};

/** A long name cut where it may break: after a hyphen, an underscore, a dot, a slash or a colon, never in the middle of a word. */
export const breakParts = (text: string): string[] => text.split(/(?<=[-_./:])/);
