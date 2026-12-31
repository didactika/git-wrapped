/** Without accents and in lower case, to search. */
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** A host as it is compared: lower case, without protocol or closing slashes. */
export const hostName = (h: string) =>
  h
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '');
