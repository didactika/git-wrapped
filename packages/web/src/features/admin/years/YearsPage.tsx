import { useMemo, useState } from 'preact/hooks';
import { dayOf, opensOn, resolvePeriod, type YearsContext } from '@git-wrapped/core';
import {
  canPublish,
  firstAutomatic,
  hideAll,
  listedYears,
  modeOf,
  readRule,
  setAutomatic,
  setMode,
  setYear,
  stateOf,
  withDesigns,
  yearsValue,
} from './years';
import type { Mode, YearsKey } from './years.types';
import { useApp } from '../../../app/ctx';
import { DESIGNS, lookOf } from '../../../story/designs';
import { hrefs } from '../../../app/route';
import { Alert, Badge, Button, Card, EmptyState, LinkButton, Skeleton, Switch } from '../../../ui/kit';
import { SelectField, TextField } from '../../../ui/inputs';
import { dateText, numberFmt } from '../shared/format';
import { PageHead } from '../shared/parts';
import { useAdmin } from '../shared/state';
import { DataTable } from '../shared/table';
import type { Col, Sort } from '../shared/table.types';

interface Row {
  year: number;
  people: number | null;
  preview: string | null;
}

/** Which years are published: the rule, and every year with what the next build will do with it. */
export function YearsPage() {
  const { t, locale, cfg, person } = useApp();
  const a = useAdmin();
  const nf = numberFmt(locale);
  const config = a.config;
  const rule = readRule(config.years);
  const published = readRule(a.baseConfig.years);
  const period = (config.period as { mode?: string; rollover?: string } | undefined) ?? {};
  const ctx: YearsContext = useMemo(
    () => ({
      now: new Date(),
      timezone: (config.timezone as string | undefined) ?? 'UTC',
      publishOn: (config.publish_on as string | undefined) ?? null,
      rollover: period.rollover,
    }),
    [config.timezone, config.publish_on, period.rollover],
  );
  const [sort, setSort] = useState<Sort>({ key: 'year', dir: -1 });
  const [earlier, setEarlier] = useState(0);

  // An encrypted instance tells its administrators how many people have something in each year; an open one only knows the published ones.
  const counts = useMemo(() => {
    if (a.data.years) return new Map(a.data.years.map((y) => [y.year, y.people]));
    const out = new Map<number, number>();
    for (const p of a.data.index ?? []) if (!p.demo) for (const y of p.years) out.set(y, (out.get(y) ?? 0) + 1);
    return out;
  }, [a.data.years, a.data.index]);
  const own = person.status === 'ready' ? person.file.light?.preview : undefined;
  const years = listedYears([...counts.keys(), ...(own ?? []).map((y) => y.year)], [published, rule], ctx, earlier);
  const thisYear = Number(dayOf(ctx.now.toISOString(), ctx.timezone).slice(0, 4));
  // A year that has not started has nobody yet; that is not a figure to show.
  const rows: Row[] = years.map((year) => ({
    year,
    people: year > thisYear ? null : (counts.get(year) ?? (a.data.years ? 0 : null)),
    preview: own?.find((y) => y.year === year)?.key ?? null,
  }));
  rows.sort(
    (x, y) =>
      ((sort.key === 'people'
        ? (x.people ?? -1) - (y.people ?? -1)
        : sort.key === 'state'
          ? stateOf(rule, x.year, ctx).localeCompare(stateOf(rule, y.year, ctx))
          : x.year - y.year) || x.year - y.year) * sort.dir,
  );

  // Saving the page records the design each year already wears, so nothing that comes later moves it.
  // What each year wears, hidden ones too where the build can tell the administration.
  const known = { ...a.data.designs, ...cfg.designs };
  const write = (next: YearsKey) => {
    const value = yearsValue(next, a.baseConfig.years);
    a.setKey(
      'years',
      value === a.baseConfig.years ? value : withDesigns(value, { ...known, ...next.designs }),
      'years',
    );
  };
  const designName = (d: (typeof DESIGNS)[number]) => d.name[locale.startsWith('es') ? 'es' : 'en'];
  const mode = modeOf(rule);
  const number =
    mode === 'last'
      ? (rule.open as { last: number }).last
      : mode === 'from'
        ? (rule.open as { from: number }).from
        : null;
  const [typed, setTyped] = useState<string | null>(null);
  const typeNumber = (v: string) => {
    setTyped(v);
    const n = Number(v);
    if (mode === 'last' && Number.isInteger(n) && n >= 1 && n <= 100) write({ ...rule, open: { last: n } });
    else if (mode === 'from' && Number.isInteger(n) && n >= 1970 && n <= 9999) write({ ...rule, open: { from: n } });
  };
  const numberErr =
    typed !== null && number !== null && typed !== String(number)
      ? t(mode === 'last' ? 'adm.years.err.last' : 'adm.years.err.from')
      : null;

  const gained = years.filter(
    (y) => stateOf(rule, y, ctx) === 'published' && stateOf(published, y, ctx) !== 'published',
  );
  const lost = years.filter((y) => stateOf(rule, y, ctx) !== 'published' && stateOf(published, y, ctx) === 'published');
  const autoChanged = (rule.automatic_from ?? null) !== (published.automatic_from ?? null) && mode !== 'all';
  const changed = a.ops.some((o) => o.file === 'config' && o.key === 'years');
  const list = (l: number[]) => [...l].sort((x, y) => x - y).join(', ');
  const outside = years.some((y) => {
    const s = stateOf(rule, y, ctx);
    return s !== 'published' && s !== 'scheduled' && !canPublish(rule, y, ctx);
  });

  if (period.mode && period.mode !== 'calendar-year') {
    return (
      <div class="adm-stack">
        <PageHead title={t('adm.nav.years')} lede={t('adm.years.lede')} />
        <Alert tone="info">{t('adm.years.notCalendar')}</Alert>
      </div>
    );
  }

  // The years the build archives: those before the current Wrapped that have ended.
  const archive = a.data.archive;
  const closedBefore = Math.min(
    thisYear,
    Number(
      resolvePeriod({ mode: 'calendar-year', rollover: period.rollover }, ctx.now, ctx.timezone).start.slice(0, 4),
    ),
  );
  const archived = (year: number) => archive?.find((y) => y.year === year);
  const older = (archive ?? []).filter((y) => y.older > 0).map((y) => y.year);
  const changedInputs = (archive ?? []).filter((y) => y.changed > 0).map((y) => y.year);
  const incomplete = (archive ?? []).filter((y) => y.incomplete > 0).map((y) => y.year);

  const cols: Col<Row>[] = [
    {
      key: 'year',
      label: t('adm.years.col.year'),
      sortable: true,
      main: true,
      render: (r) => (
        <span class="cell-badges">
          <b>{r.year}</b>
          {r.year === thisYear && <Badge tone="info">{t('adm.years.running')}</Badge>}
        </span>
      ),
    },
    {
      key: 'state',
      label: t('adm.years.col.state'),
      sortable: true,
      render: (r) => {
        const s = stateOf(rule, r.year, ctx);
        return (
          <Badge
            tone={
              s === 'published' ? 'success' : s === 'scheduled' ? 'primary' : s === 'closed' ? 'warning' : 'secondary'
            }
          >
            {s === 'scheduled'
              ? t('adm.years.state.scheduled', { date: dateText(locale, opensOn(r.year, ctx)) })
              : t(`adm.years.state.${s}`)}
          </Badge>
        );
      },
    },
    {
      key: 'people',
      label: t('adm.years.col.people'),
      sortable: true,
      align: 'end',
      render: (r) =>
        r.people === null ? (
          <span class="muted" title={r.year > thisYear ? undefined : t('adm.years.unknown')}>
            –
          </span>
        ) : (
          nf.format(r.people)
        ),
    },
    ...(archive
      ? [
          {
            key: 'archive',
            label: t('adm.years.col.archive'),
            render: (r: Row) => {
              const kept = archived(r.year);
              if (r.year >= closedBefore || (!kept && !r.people)) return <span class="muted">–</span>;
              if (!kept) return <Badge tone="secondary">{t('adm.years.archive.none')}</Badge>;
              const state = kept.incomplete ? 'incomplete' : kept.older ? 'older' : kept.changed ? 'changed' : 'kept';
              return <Badge tone={state === 'kept' ? 'success' : 'warning'}>{t(`adm.years.archive.${state}`)}</Badge>;
            },
          },
        ]
      : []),
    {
      key: 'design',
      label: t('adm.years.col.design'),
      render: (r) => {
        const set = rule.designs?.[String(r.year)];
        const wears =
          set === undefined
            ? known[String(r.year)]
            : typeof set === 'string'
              ? { id: set, palette: known[String(r.year)]?.id === set ? known[String(r.year)]!.palette : 0 }
              : set;
        // An open site says nothing of a year it does not publish: its design is dealt by the build that publishes it.
        if (!wears) return <span class="muted">–</span>;
        const look = lookOf(r.year, { [r.year]: wears });
        return (
          <span class="year-actions">
            <span class="swatches" aria-hidden="true">
              {(['blue', 'lemon', 'pink'] as const).map((k) => (
                <i key={k} style={{ background: look.palette[k] }} />
              ))}
            </span>
            {DESIGNS.length > 1 ? (
              <SelectField
                label={t('adm.years.designOf', { year: r.year })}
                value={look.meta.id}
                onChange={(v) =>
                  write({
                    ...rule,
                    designs: {
                      ...rule.designs,
                      [String(r.year)]: {
                        id: v,
                        palette: known[String(r.year)]?.id === v ? known[String(r.year)]!.palette : 0,
                      },
                    },
                  })
                }
                options={DESIGNS.map((d) => ({ value: d.id, label: designName(d) }))}
              />
            ) : (
              <span>{designName(look.meta)}</span>
            )}
          </span>
        );
      },
    },
    {
      key: 'publish',
      label: t('adm.years.col.publish'),
      render: (r) => {
        const s = stateOf(rule, r.year, ctx);
        const on = s === 'published' || s === 'scheduled';
        const reach = on || canPublish(rule, r.year, ctx);
        return (
          <span class="year-actions">
            <Switch
              label={t('adm.years.publish', { year: r.year })}
              checked={on}
              disabled={!reach}
              title={reach ? undefined : t('adm.years.outside')}
              onChange={(v) => write(setYear(rule, r.year, v, ctx))}
            />
            {r.preview && (
              <LinkButton
                round
                variant="link"
                icon="eye"
                label={t('adm.years.preview', { year: r.year })}
                title={t('adm.years.preview', { year: r.year })}
                href={hrefs.wrapped(r.preview)}
              />
            )}
          </span>
        );
      },
    },
  ];

  return (
    <div class="adm-stack">
      <PageHead title={t('adm.nav.years')} lede={t('adm.years.lede')} />
      {!cfg.encrypted && !cfg.demo && <Alert tone="info">{t('adm.years.open')}</Alert>}
      <Card title={t('adm.years.rule')}>
        <div class="form-grid">
          <SelectField<Mode>
            label={t('adm.years.mode')}
            value={mode}
            onChange={(m) => {
              setTyped(null);
              write(setMode(rule, m, years, ctx));
            }}
            options={(['all', 'last', 'from', 'chosen'] as const).map((m) => ({
              value: m,
              label: t(`adm.years.mode.${m}`),
            }))}
          />
          {number !== null && (
            <TextField
              label={t(mode === 'last' ? 'adm.years.last' : 'adm.years.from')}
              type="number"
              inputMode="numeric"
              value={typed ?? String(number)}
              onInput={typeNumber}
              error={numberErr}
            />
          )}
        </div>
        <Switch
          label={t('adm.years.auto')}
          checked={mode === 'all' || rule.automatic_from !== undefined}
          disabled={mode === 'all'}
          onChange={(v) => write(setAutomatic(rule, v ? (published.automatic_from ?? firstAutomatic(ctx)) : null))}
        />
        <p class="form-hint">
          {mode === 'all'
            ? t('adm.years.autoAll')
            : rule.automatic_from !== undefined
              ? t('adm.years.autoFrom', { year: rule.automatic_from })
              : t('adm.years.autoOff')}
        </p>
        <div>
          <Button
            variant="outline"
            size="sm"
            disabled={!years.some((y) => stateOf(rule, y, ctx) === 'published')}
            onClick={() => {
              setTyped(null);
              write(hideAll(rule, ctx));
            }}
          >
            {t('adm.years.hideAll')}
          </Button>
        </div>
      </Card>
      {changed && (
        <Alert
          tone="warning"
          title={t('adm.years.summary')}
          actions={
            <LinkButton variant="outline" size="sm" icon="pr" href={hrefs.admin('changes')}>
              {t('adm.years.review')}
            </LinkButton>
          }
        >
          {gained.length > 0 && <div>{t('adm.years.gained', { years: list(gained) })}</div>}
          {lost.length > 0 && <div>{t('adm.years.lost', { years: list(lost) })}</div>}
          {autoChanged && (
            <div>
              {rule.automatic_from !== undefined
                ? t('adm.years.autoFrom', { year: rule.automatic_from })
                : t('adm.years.autoOff')}
            </div>
          )}
          {!gained.length && !lost.length && !autoChanged && <div>{t('adm.years.same')}</div>}
        </Alert>
      )}
      {/* The reason of a disabled switch is said here too: a touch screen shows no tooltip. */}
      {outside && <p class="muted small">{t('adm.years.outsideSome')}</p>}
      {a.data.status !== 'ready' ? (
        <Skeleton lines={7} />
      ) : (
        <div class="years-table">
          <DataTable
            columns={cols}
            rows={rows}
            rowId={(r) => String(r.year)}
            label={t('adm.nav.years')}
            sort={sort}
            onSort={setSort}
            rowLabel={(r) => String(r.year)}
            empty={<EmptyState icon="calendar" title={t('adm.nav.years')} />}
          />
        </div>
      )}
      {older.length > 0 && <p class="muted small">{t('adm.years.archive.olderNote', { years: list(older) })}</p>}
      {changedInputs.length > 0 && (
        <p class="muted small">{t('adm.years.archive.changedNote', { years: list(changedInputs) })}</p>
      )}
      {incomplete.length > 0 && (
        <p class="muted small">{t('adm.years.archive.incompleteNote', { years: list(incomplete) })}</p>
      )}
      {!cfg.encrypted && (
        <div>
          <Button variant="outline" size="sm" icon="plus" onClick={() => setEarlier(earlier + 5)}>
            {t('adm.years.earlier')}
          </Button>
        </div>
      )}
    </div>
  );
}
