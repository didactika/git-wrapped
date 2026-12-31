/** The lines of a piece a design may play. */
export const LINES = ['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'perc', 'bass', 'arp'] as const;
export type LineName = (typeof LINES)[number];
