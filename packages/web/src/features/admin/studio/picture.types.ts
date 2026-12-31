export type SourceProblem = 'svg' | 'type' | 'big' | 'unreadable';

export interface Crop {
  /** 1 shows as much as the square can take; more comes closer. */ zoom: number;
  /** Where the square lies over what is left out, from 0 to 1 on each axis. */ x: number;
  y: number;
}
