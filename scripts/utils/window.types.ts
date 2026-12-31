/** What the scripts hang on the window of the page under test. */
export interface AudioSpy {
  created: number;
  closed: number;
  states: string[];
  peak: number;
  window: number[];
  ctx?: AudioContext;
  an?: AnalyserNode;
  buf?: Float32Array<ArrayBuffer>;
}

export interface SharedData {
  files: { name: string; type: string; size: number }[];
  text?: string;
  title?: string;
}

declare global {
  interface Window {
    __csp: string[];
    __heard: string[];
    __shared: SharedData[];
    __themeAtLoad?: string;
    __ac: AudioSpy;
    __hz: Set<number>;
    __late?: boolean | null;
    __marker?: number;
    __prompted?: number;
    __out: string[];
    __frames: number;
    __raf: number;
  }
}
