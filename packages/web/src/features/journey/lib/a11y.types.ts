/** The data of a chart as text: a table for screen readers (and for the «view as table» switch) and the sentence read when a point is reached with the keyboard. */
export interface TableData {
  head: string[];
  rows: (string | number)[][];
}
