import { numberFmt } from '../../../features/admin/shared/format';
import type { Metric } from '../model';

/** How a sheet writes its figures, in one language. */
export function metricFormat(locale: string): (m: Metric, v: number) => string {
  const nf = new Map<number, Intl.NumberFormat>();
  const fmt = (v: number, dec = 0) => {
    let f = nf.get(dec);
    if (!f) {
      f = numberFmt(locale, { minimumFractionDigits: dec, maximumFractionDigits: dec });
      nf.set(dec, f);
    }
    return f.format(v);
  };
  return (m: Metric, v: number): string => `${m.prefix ?? ''}${fmt(v, m.decimals ?? 0)}${m.suffix ?? ''}`;
}
