import type { DiffLine } from './ops.types';
import type { FileId } from './ops';

export interface Output {
  file: FileId;
  path: string;
  before: string | null;
  after: string;
  diff: DiffLine[];
  /** The text shown is only what the draft writes: the file itself could not be read. */ snippet: boolean;
}
