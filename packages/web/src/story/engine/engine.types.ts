import type { TFn } from '@git-wrapped/core';
import type { DesignModule, Look } from '../designs';

export interface StoryOptions {
  t: TFn;
  locale: string;
  /** Screen to start with (0 by default). */ start?: number;
  /** Seconds of a normal screen. */ seconds?: number;
  /** The look of the year and the design that draws it. */ look: Look;
  design: DesignModule;
  /** Where leaving the story leads: the cross a phone shows over the stage. */ exit?: string;
}
export interface StoryHandle {
  destroy(): void;
}
