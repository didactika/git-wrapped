import type { ComponentChildren } from 'preact';

export interface Col<R> {
  key: string;
  label: string;
  render: (r: R) => ComponentChildren;
  sortable?: boolean;
  align?: 'end';
  /** Hidden below this width (the card layout shows every column). */ from?: 'sm' | 'md' | 'lg';
  /** The cell that names the row in the card layout. */ main?: boolean;
}

export interface Sort {
  key: string;
  dir: 1 | -1;
}
