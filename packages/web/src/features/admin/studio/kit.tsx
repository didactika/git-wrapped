import type { ComponentChildren } from 'preact';
import { getMetric, type Dict } from '@git-wrapped/core';
import { useApp } from '../../../app/ctx';
import type { T } from './kit.types';

/** Name of a metric: its text if there is one, otherwise the label it was declared with. */
export const metricName = (t: T, id: string): string => {
  const k = `adm.metric.${id}`;
  const v = t(k);
  return v === k ? (getMetric(id)?.label ?? id) : v;
};

/** A block of a section: a small heading, an optional line under it and the controls. */
export function Block({
  title,
  hint,
  side,
  children,
  id,
}: {
  title: string;
  hint?: ComponentChildren;
  side?: ComponentChildren;
  children: ComponentChildren;
  id?: string;
}) {
  return (
    <section class="ed-block" id={id} aria-label={title}>
      <header class="ed-block-head">
        <h3>{title}</h3>
        {side}
      </header>
      {hint && <p class="form-hint">{hint}</p>}
      {children}
    </section>
  );
}
export type { Dict };
export const useT = (): T => useApp().t as T;
