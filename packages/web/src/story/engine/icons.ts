/** The drawings of the controls of the player. */
export const SVG = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const P = {
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4l12 8-12 8z',
  share: 'M12 16V4M7 8l5-5 5 5M5 13v7h14v-7',
  close: 'M6 6l12 12M18 6L6 18',
};
