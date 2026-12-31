/* A state with its icon and, within reach of pointer, keyboard and touch, the rule behind it. */
import { useEffect, useId, useRef } from 'preact/hooks';
import { ACTIVE_DAYS, FEW_COMMITS, STATUS_LOOK } from './status';
import type { Status } from './status.types';
import { useApp } from '../../../app/ctx';
import { Icon } from '../../../ui/icons';
import { dateText, numberFmt } from './format';

/** What the person shown did; without it (the legend of the dashboard) only the rule is told. */
export interface StatusFacts {
  last: string | null;
  commits: number;
}

export function StatusBadge({ status, facts }: { status: Status; facts?: StatusFacts }) {
  const { t, locale, cfg } = useApp();
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const stop = useRef<() => void>(() => {});
  const look = STATUS_LOOK[status];
  const name = t(`dash.status.${status}`);
  const rule = t(`adm.status.rule.${status}`, { few: FEW_COMMITS, days: ACTIVE_DAYS });
  const lines = [
    ...(facts
      ? [facts.last ? t('adm.status.last', { date: dateText(locale, facts.last) }) : t('adm.status.noCommit')]
      : []),
    ...(facts && status === 'puntual' ? [t('adm.status.count', { n: numberFmt(locale).format(facts.commits) })] : []),
    ...(status === 'puntual'
      ? [t('adm.status.merges')]
      : [t('adm.status.sync', { date: dateText(locale, cfg.generatedAt) })]),
  ];
  const isOpen = () => !!pop.current?.matches(':popover-open');
  /** Under the badge, or above it when there is no room, and never off the screen. */
  const place = () => {
    const b = btn.current?.getBoundingClientRect();
    const p = pop.current;
    if (!b || !p) return;
    const w = p.offsetWidth;
    const h = p.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    p.style.left = `${Math.max(8, Math.min(b.left, vw - w - 8))}px`;
    p.style.top = `${b.bottom + 6 + h > vh - 8 && b.top - 6 - h >= 8 ? b.top - 6 - h : b.bottom + 6}px`;
  };
  const toggled = () => {
    stop.current();
    stop.current = () => {};
    if (!isOpen()) return;
    place();
    // A list that scrolls would leave the box behind: it closes instead.
    const hide = () => pop.current?.hidePopover();
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    stop.current = () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  };
  useEffect(() => () => stop.current(), []);
  return (
    <span
      class="status-wrap"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && isOpen()) {
          e.preventDefault();
          e.stopPropagation();
          pop.current?.hidePopover();
          btn.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={btn}
        class="btn btn-link status-why"
        data-status={status}
        {...{ popovertarget: id }}
        aria-label={t('adm.status.label', { status: name })}
        aria-describedby={id}
        title={rule}
      >
        <span class={`badge badge-${look.tone}`}>
          <Icon name={look.icon} size={13} />
          {name}
          <Icon name="info" size={12} class="status-more" />
        </span>
      </button>
      <div ref={pop} id={id} class="popover" role="note" onToggle={toggled} {...{ popover: 'auto' }}>
        <div class="popover-body">
          <p>
            <b>{name}.</b> {rule}
          </p>
          {lines.map((l) => (
            <p key={l} class="muted">
              {l}
            </p>
          ))}
        </div>
      </div>
    </span>
  );
}
