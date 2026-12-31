/** A stretch of months (YYYY-MM, both ends included). `null` means no limit on that side. */
export interface Range {
  id: string;
  from: string | null;
  to: string | null;
}
