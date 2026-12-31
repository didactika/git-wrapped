import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { useApp } from '../../../app/ctx';
import { Button, pageSizes } from '../../../ui/kit';
import { Icon } from '../../../ui/icons';
import { useSteadyColumns } from './columns';
import { cx } from '../../../utils/cx';
import type { Col, Sort } from './table.types';

/**
 * A list with a sticky head, sortable columns, row selection and the pager of the other lists. On a narrow screen every row becomes a card:
 * the main column is its title and the others keep their labels, so nothing needs a sideways scroll.
 */
export function DataTable<R>({
  columns,
  rows,
  rowId,
  label,
  empty,
  sort,
  onSort,
  selected,
  onSelect,
  onOpen,
  rowClass,
  rowLabel,
}: {
  columns: Col<R>[];
  rows: R[];
  rowId: (r: R) => string;
  label: string;
  empty: ComponentChildren;
  sort: Sort;
  onSort: (s: Sort) => void;
  selected?: ReadonlySet<string>;
  onSelect?: (ids: string[], on: boolean) => void;
  onOpen?: (r: R) => void;
  rowClass?: (r: R) => string | false | undefined;
  rowLabel: (r: R) => string;
}) {
  const { t } = useApp();
  const [size, setSize] = useState<number | 'all'>(12);
  const [page, setPage] = useState(0);
  const id = useId();
  const top = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLTableElement>(null);
  useSteadyColumns(top, table, rows.length > 0);
  const sizes = pageSizes(rows.length);
  const eff = sizes.includes(size) ? size : 'all';
  const per = eff === 'all' ? Math.max(1, rows.length) : eff;
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const cur = Math.min(page, pages - 1);
  const slice = rows.slice(cur * per, cur * per + per);
  useEffect(() => setPage(0), [rows.length]);
  useEffect(() => {
    top.current?.scrollTo({ top: 0 });
  }, [cur, sort.key, sort.dir]);
  const all = slice.length > 0 && slice.every((r) => selected?.has(rowId(r)));
  const some = !all && slice.some((r) => selected?.has(rowId(r)));
  const th = (c: Col<R>) => (
    <th
      key={c.key}
      scope="col"
      class={cx(c.align === 'end' && 'text-end', c.from && `from-${c.from}`)}
      aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : c.sortable ? 'none' : undefined}
    >
      {c.sortable ? (
        <button
          type="button"
          class="th-sort"
          onClick={() =>
            onSort(sort.key === c.key ? { key: c.key, dir: sort.dir === 1 ? -1 : 1 } : { key: c.key, dir: 1 })
          }
        >
          {c.label}
          <Icon name="sort" size={14} />
        </button>
      ) : (
        c.label
      )}
    </th>
  );
  if (!rows.length) return <div class="tablewrap is-empty dtable-empty">{empty}</div>;
  const from = cur * per + 1;
  const to = Math.min(rows.length, cur * per + per);
  return (
    <div class="table-box dtable">
      <div class="dtable-sort">
        <label class="dtable-sort-by">
          <span>{t('adm.table.sortBy')}</span>
          <select
            class="form-select"
            value={sort.key}
            onChange={(e) => onSort({ key: (e.target as HTMLSelectElement).value, dir: sort.dir })}
          >
            {columns
              .filter((c) => c.sortable)
              .map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
          </select>
        </label>
        <Button
          round
          variant="link"
          icon="sort"
          label={sort.dir === 1 ? t('adm.table.ascending') : t('adm.table.descending')}
          onClick={() => onSort({ key: sort.key, dir: sort.dir === 1 ? -1 : 1 })}
        />
      </div>
      <div class="tablewrap" data-region="tablewrap" ref={top} tabIndex={0} role="region" aria-label={label}>
        <table class="table" ref={table} aria-describedby={`${id}-n`}>
          <thead>
            <tr>
              {onSelect && (
                <th scope="col" class="sel-col">
                  <input
                    type="checkbox"
                    class="check"
                    aria-label={t('adm.table.selectAll')}
                    checked={all}
                    ref={(el) => {
                      if (el) el.indeterminate = some;
                    }}
                    onChange={() => onSelect(slice.map(rowId), !all)}
                  />
                </th>
              )}
              {columns.map(th)}
            </tr>
          </thead>
          <tbody>
            {slice.map((r) => {
              const rid = rowId(r);
              const on = !!selected?.has(rid);
              return (
                <tr key={rid} class={cx(on && 'is-selected', rowClass?.(r))}>
                  {onSelect && (
                    <td class="sel-col">
                      <input
                        type="checkbox"
                        class="check"
                        aria-label={t('adm.table.selectRow', { name: rowLabel(r) })}
                        checked={on}
                        onChange={() => onSelect([rid], !on)}
                      />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      data-label={c.label}
                      class={cx(c.align === 'end' && 'text-end', c.from && `from-${c.from}`, c.main && 'is-main')}
                    >
                      {c.render(r)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div class="pager">
        <label class="pager-size">
          <span>{t('table.rows')}</span>
          <select
            class="form-select"
            value={String(eff)}
            onChange={(e) => {
              const v = (e.target as HTMLSelectElement).value;
              setSize(v === 'all' ? 'all' : Number(v));
              setPage(0);
            }}
          >
            {sizes.map((s) => (
              <option key={s} value={String(s)}>
                {s === 'all' ? t('table.all') : s}
              </option>
            ))}
          </select>
        </label>
        <span class="pager-range" id={`${id}-n`}>
          {t('table.range', { from, to, total: rows.length })}
        </span>
        <Button
          round
          variant="link"
          icon="back"
          label={t('table.prev')}
          disabled={cur === 0}
          onClick={() => setPage(cur - 1)}
        />
        <Button
          round
          variant="link"
          icon="next"
          label={t('table.next')}
          disabled={cur >= pages - 1}
          onClick={() => setPage(cur + 1)}
        />
      </div>
    </div>
  );
}
