/* The detail panel of one person: who they are, what they did, where, with which accounts, and what can be done. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { partialAccount, writtenAccount } from './people';
import type { PersonRow } from './people.types';
import { monthly, monthsOf } from '../shared/stats';
import { useApp } from '../../../app/ctx';
import { hrefs } from '../../../app/route';
import { Alert, Badge, Button, StatTile } from '../../../ui/kit';
import { TextField } from '../../../ui/inputs';
import { Drawer } from '../../../ui/overlay';
import { AccountChip, AccountLine } from '../shared/accounts';
import { useAccountForm } from './AccountForm';
import { dateText, initialsOf, monthText, numberFmt } from '../shared/format';
import { AreaChart, HBars, TokenInput } from '../shared/parts';
import { useAdmin } from '../shared/state';
import { StatusBadge } from '../shared/StatusBadge';

export interface PersonDrawerProps {
  row: PersonRow;
  all: PersonRow[];
  /** The rows of the list as it is filtered and sorted: what «previous» and «next» walk. */
  list: PersonRow[];
  onClose: () => void;
  configured: boolean;
  out: boolean;
  changed: boolean;
  onExclude: () => void;
  onBring: () => void;
  onMerge: () => void;
}

export function PersonDrawer({
  row,
  all,
  list,
  onClose,
  configured,
  out,
  changed,
  onExclude,
  onBring,
  onMerge,
}: PersonDrawerProps) {
  const a = useAdmin();
  const { t } = useApp();
  const i = list.findIndex((p) => p.id === row.id);
  const go = (p: PersonRow | undefined) => {
    if (p) location.hash = hrefs.admin('people', p.id);
  };
  // The panel stays open from one person to the next: it goes back to the top, and keeps the keyboard when the arrow that had it is disabled.
  useEffect(() => {
    const box = document.querySelector<HTMLElement>('.drawer.person-drawer');
    box?.querySelector('.overlay-body')?.scrollTo({ top: 0 });
    if (box && !box.contains(document.activeElement)) box.focus({ preventScroll: true });
  }, [row.id]);
  return (
    <Drawer
      class="person-drawer"
      title={row.name}
      eyebrow={t('adm.people.detail')}
      closeLabel={t('ui.close')}
      onClose={onClose}
      focusClose
      media={
        <span class="avatar lg" aria-hidden="true">
          {initialsOf(row.name)}
        </span>
      }
      meta={
        <div class="person-meta" key={row.id}>
          <span class="cell-badges">
            {row.status && <StatusBadge status={row.status} facts={{ last: row.last, commits: row.total }} />}
            {out && <Badge tone="warning">{t('adm.people.willLeave')}</Badge>}
            {changed && !out && !a.saving && (
              <a class="badge badge-primary" href={hrefs.admin('changes')}>
                {t('adm.people.changed')}
              </a>
            )}
          </span>
          {row.accounts.length > 0 && (
            <span class="acct-list">
              {row.accounts.map((x) => (
                <AccountChip key={`${x.platform}:${x.host ?? ''}:${x.login}`} account={x} />
              ))}
            </span>
          )}
        </div>
      }
      footer={
        <>
          <span class="drawer-nav">
            <Button
              round
              variant="link"
              icon="back"
              label={t('nav.prevItem')}
              title={t('nav.prevItem')}
              disabled={i <= 0}
              onClick={() => go(list[i - 1])}
            />
            <span class="muted small">{i >= 0 ? `${i + 1} / ${list.length}` : ''}</span>
            <Button
              round
              variant="link"
              icon="next"
              label={t('nav.nextItem')}
              title={t('nav.nextItem')}
              disabled={i < 0 || i >= list.length - 1}
              onClick={() => go(list[i + 1])}
            />
          </span>
          {out ? (
            <Button variant="primary" icon="refresh" onClick={onBring}>
              {t('adm.people.cancelExclude')}
            </Button>
          ) : (
            <Button variant="primary" icon="merge" onClick={onMerge} disabled={all.length < 2}>
              {t('adm.people.mergeWith')}
            </Button>
          )}
        </>
      }
    >
      <PersonBody key={row.id} row={row} all={all} configured={configured} out={out} onExclude={onExclude} />
    </Drawer>
  );
}

const SHOWN_PROJECTS = 8;

function PersonBody({
  row,
  all,
  configured,
  out,
  onExclude,
}: {
  row: PersonRow;
  all: PersonRow[];
  configured: boolean;
  out: boolean;
  onExclude: () => void;
}) {
  const { t, locale } = useApp();
  const a = useAdmin();
  const nf = numberFmt(locale);
  const sum = a.data.summary?.find((s) => s.id === row.id);
  const entry = ((a.config.people as Record<string, unknown>[] | undefined) ?? []).find((p) => p?.id === row.id) as
    | {
        name?: string;
        accounts?: { platform: string; host?: string; login: string }[];
        aliases?: string[];
        lang?: string;
      }
    | undefined;
  const [name, setName] = useState(entry?.name ?? row.name);
  useEffect(() => setName(entry?.name ?? row.name), [entry?.name]);
  const [adding, setAdding] = useState(false);
  const [everyProject, setEveryProject] = useState(false);
  const mine = entry?.accounts ?? row.accounts;
  const others = useMemo(() => all.filter((p) => p.id !== row.id), [all, row.id]);
  const form = useAccountForm(others, mine);
  const base = () => ({ id: row.id, name, accounts: entry?.accounts ?? row.accounts.map(writtenAccount) });
  const partial = entry ? [] : row.accounts.filter(partialAccount);
  const rename = (v: string) => {
    setName(v);
    if (v.trim())
      a.put(
        { k: 'upsert', file: 'config', key: 'people', id: row.id, value: { ...base(), name: v.trim() } },
        `name:${row.id}`,
      );
  };
  const addAccount = () => {
    const acc = form.account;
    if (!acc) return;
    a.put({
      k: 'upsert',
      file: 'config',
      key: 'people',
      id: row.id,
      value: { ...base(), name, accounts: [...base().accounts, acc] },
    });
    form.reset();
    setAdding(false);
    a.notify(t('adm.acct.added', { login: acc.login }), a.undo);
  };
  const aliases = entry?.aliases ?? [];
  // From the first month of the person to the last one of the site, so that a silence shows.
  const series = useMemo(() => {
    const everyone = monthsOf(a.data.summary ?? []);
    const own = sum ? monthsOf([sum]) : [];
    return own.length
      ? monthly([sum!], { id: 'own', from: own[0]!, to: everyone[everyone.length - 1]! }, everyone)
      : [];
  }, [a.data.summary, sum]);
  const repos = sum
    ? Object.entries(sum.repos)
        .map(([n, v]) => ({ n, c: v.commits }))
        .sort((x, y) => y.c - x.c || x.n.localeCompare(y.n))
    : [];
  return (
    <>
      {sum && (
        <div class="tiles person-figures">
          <StatTile
            label={t('adm.people.commitsAll')}
            value={nf.format(row.total)}
            hint={t('adm.people.in12', { n: nf.format(row.commits) })}
          />
          <StatTile label={t('adm.people.prs')} value={nf.format(row.prs)} />
          <StatTile label={t('adm.people.reviews')} value={nf.format(row.reviews)} />
          <StatTile label={t('dash.th.projects')} value={nf.format(repos.length)} />
          <StatTile label={t('adm.people.firstCommit')} value={dateText(locale, row.first)} />
          <StatTile label={t('adm.people.lastCommit')} value={dateText(locale, row.last)} />
        </div>
      )}
      {series.length > 1 && (
        <section class="drawer-sec">
          <h3>{t('adm.people.overTime')}</h3>
          <AreaChart
            data={series}
            label={t('adm.people.overTimeAria', { name: row.name })}
            format={(n) => t('u.commits', { n })}
            monthLabel={(m) => monthText(locale, m)}
          />
        </section>
      )}
      {repos.length > 0 && (
        <section class="drawer-sec">
          <h3>{t('dash.projects')}</h3>
          <HBars
            label={t('dash.projects')}
            rows={(everyProject ? repos : repos.slice(0, SHOWN_PROJECTS)).map((r) => ({
              key: r.n,
              name: r.n,
              value: r.c,
              text: nf.format(r.c),
            }))}
          />
          {repos.length > SHOWN_PROJECTS && (
            <Button
              size="sm"
              variant="link"
              class="show-all"
              aria-expanded={everyProject}
              onClick={() => setEveryProject(!everyProject)}
            >
              {everyProject
                ? t('adm.people.fewerProjects')
                : t('adm.people.allProjects', { n: nf.format(repos.length) })}
            </Button>
          )}
        </section>
      )}
      <section class="drawer-sec">
        <div class="sec-head">
          <h3>{t('adm.people.accounts')}</h3>
          <Button size="sm" variant="outline" icon="plus" onClick={() => setAdding(!adding)} aria-expanded={adding}>
            {t('adm.acct.add')}
          </Button>
        </div>
        <ul class="listing compact">
          {mine.map((x) => (
            <li key={`${x.platform}:${x.host ?? ''}:${x.login}`}>
              <AccountLine account={x} />
            </li>
          ))}
          {!mine.length && <li class="muted">{t('adm.acct.none')}</li>}
        </ul>
        {partial.length > 0 && (
          <Alert tone="warning">{t('adm.acct.partial', { accounts: partial.map((x) => x.login).join(', ') })}</Alert>
        )}
        {adding && (
          <div class="acct-form">
            {form.fields}
            <Button variant="primary" icon="plus" disabled={!form.account} onClick={addAccount}>
              {t('adm.acct.addDraft')}
            </Button>
          </div>
        )}
      </section>
      <section class="drawer-sec">
        <h3>{t('adm.people.name')}</h3>
        <TextField
          label={t('adm.people.displayName')}
          value={name}
          onInput={rename}
          error={name.trim() ? null : t('data.err.required')}
          hint={t('adm.people.nameHint')}
        />
        <TokenInput
          label={t('adm.people.aliasLabel')}
          values={aliases}
          spaces={false}
          hint={t('adm.people.aliasHint')}
          removeLabel={(v) => t('adm.remove', { name: v })}
          placeholder="name@example.com"
          onChange={(v) =>
            a.put({ k: 'upsert', file: 'config', key: 'people', id: row.id, value: { ...base(), name, aliases: v } })
          }
        />
        <p class="muted small">
          {t('adm.people.idLine', { id: row.id })}
          {configured ? ` · ${t('adm.people.configured')}` : ''}
        </p>
      </section>
      {!out && (
        <section class="drawer-sec drawer-danger">
          <h3>{t('adm.people.exclude')}</h3>
          <p class="muted small">{t('adm.people.excludeHint')}</p>
          <Button variant="outline" icon="exclude" class="btn-outline-danger" onClick={onExclude}>
            {t('adm.people.exclude')}
          </Button>
        </section>
      )}
    </>
  );
}
