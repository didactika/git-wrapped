import { PLATFORMS, isPlatformId } from '@git-wrapped/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { stringify } from 'yaml';
import { accountKey, accountLabel, freshId, mergeOps, partialAccount, personOps } from './people';
import type { PersonRow } from './people.types';
import { applyOps } from '../shared/ops';
import { useApp } from '../../../app/ctx';
import { hrefs } from '../../../app/route';
import { Alert, Badge, Button } from '../../../ui/kit';
import { SelectField, TextField } from '../../../ui/inputs';
import { useAccountForm } from './AccountForm';
import type { NewAccount } from './AccountForm.types';
import { AccountLine } from '../shared/accounts';
import { Modal } from '../../../ui/overlay';
import { Stepper, TokenInput } from '../shared/parts';
import { useAdmin } from '../shared/state';
import type { IndexAccount } from '../../../data/site.types';

type Check = 'idle' | 'checking' | 'found' | 'missing' | 'limit' | 'offline';
/** Asks GitHub whether the account exists. The site is allowed to talk to api.github.com; GitLab hosts are only checked by their format. */
async function checkGithub(login: string): Promise<{ state: Check; name?: string }> {
  try {
    const r = await fetch(`https://api.github.com/users/${encodeURIComponent(login)}`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (r.status === 404) return { state: 'missing' };
    if (r.status === 403 || r.status === 429) return { state: 'limit' };
    if (!r.ok) return { state: 'offline' };
    const j = (await r.json()) as { name?: string | null };
    return { state: 'found', name: j.name ?? undefined };
  } catch {
    return { state: 'offline' };
  }
}

interface Entry {
  account: NewAccount;
  check: Check;
  name?: string;
}
/** Only an account of the platform's own public server can be asked about from the browser. */
const canCheck = (a: IndexAccount): boolean =>
  isPlatformId(a.platform) && !!PLATFORMS[a.platform].account?.lookup && !a.host;

/** Adds a person step by step: who they are, which accounts they have (each one checked), what else identifies them, and a last look. */
export function AddPerson({ rows, onClose }: { rows: PersonRow[]; onClose: () => void }) {
  const { t, cfg } = useApp();
  const a = useAdmin();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [idTouched, setIdTouched] = useState(false);
  const [lang, setLang] = useState('');
  const [list, setList] = useState<Entry[]>([]);
  const [aliases, setAliases] = useState<string[]>([]);
  const taken = useMemo(
    () => [
      ...rows.map((r) => r.id),
      ...((a.config.people as { id?: string }[] | undefined) ?? []).map((p) => String(p?.id)),
    ],
    [rows, a.config.people],
  );
  const suggested = useMemo(() => freshId(name, taken), [name, taken]);
  const finalId = idTouched ? id : suggested;
  const idOk = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,63}$/.test(finalId) && !finalId.includes('..');
  const idFree = !taken.some((x) => x.toLowerCase() === finalId.toLowerCase());
  const form = useAccountForm(
    rows,
    list.map((e) => e.account),
  );

  useEffect(() => {
    // Every account whose platform can be asked is checked once.
    list.forEach((e, i) => {
      if (e.check === 'idle' && canCheck(e.account)) {
        setList((l) => l.map((x, k) => (k === i ? { ...x, check: 'checking' } : x)));
        void checkGithub(e.account.login).then((r) =>
          setList((l) => l.map((x) => (x.account === e.account ? { ...x, check: r.state, name: r.name } : x))),
        );
      }
    });
  }, [list]);

  const add = () => {
    if (form.account) {
      setList([...list, { account: form.account, check: 'idle' }]);
      form.reset();
    }
  };
  const entry = {
    id: finalId,
    name: name.trim(),
    accounts: list.map((e) => ({ ...e.account })),
    ...(aliases.length ? { aliases } : {}),
    ...(lang ? { lang } : {}),
  };
  const ops = personOps(entry);
  const snippet = useMemo(() => {
    try {
      return applyOps(null, ops, 'config');
    } catch {
      return stringify({ people: [entry] });
    }
  }, [JSON.stringify(entry)]);
  const steps = [t('adm.wiz.step.who'), t('adm.wiz.step.accounts'), t('adm.wiz.step.more'), t('adm.wiz.step.review')];
  const canNext = step === 0 ? !!name.trim() && idOk && idFree : step === 1 ? list.length > 0 : true;
  const done = () => {
    a.putMany(ops);
    a.notify(t('adm.wiz.added', { name: entry.name }), a.undo);
    onClose();
  };
  const mark: Record<Check, string> = {
    idle: '',
    checking: t('adm.acct.checking'),
    found: t('adm.acct.found'),
    missing: t('adm.acct.missing'),
    limit: t('adm.acct.limit'),
    offline: t('adm.acct.offline'),
  };

  return (
    <Modal
      size="lg"
      title={t('adm.wiz.person.title')}
      lede={t('adm.wiz.person.lede')}
      icon="users"
      closeLabel={t('ui.close')}
      onClose={onClose}
      eyebrow={<Stepper steps={steps} current={step} label={t('adm.wiz.steps')} />}
      footer={
        <>
          <Button variant="outline" onClick={step === 0 ? onClose : () => setStep(step - 1)}>
            {step === 0 ? t('adm.cancel') : t('adm.back')}
          </Button>
          {step < 3 ? (
            <Button variant="primary" disabled={!canNext} onClick={() => setStep(step + 1)}>
              {t('adm.next')}
            </Button>
          ) : (
            <Button variant="primary" icon="check" onClick={done}>
              {t('adm.wiz.toDraft')}
            </Button>
          )}
        </>
      }
    >
      {step === 0 && (
        <div class="wiz-body">
          <TextField
            label={t('adm.people.displayName')}
            value={name}
            onInput={setName}
            error={null}
            ok={!!name.trim()}
            hint={t('adm.wiz.nameHint')}
          />
          <TextField
            label={t('adm.wiz.id')}
            value={finalId}
            onInput={(v) => {
              setId(v);
              setIdTouched(true);
            }}
            mono
            error={
              name.trim() && !idOk ? t('adm.wiz.err.id') : name.trim() && !idFree ? t('adm.wiz.err.idTaken') : null
            }
            ok={!!name.trim() && idOk && idFree}
            hint={t('adm.wiz.idHint')}
          />
          <SelectField
            label={t('adm.wiz.lang')}
            value={lang}
            onChange={setLang}
            options={[
              { value: '', label: t('adm.wiz.langAuto') },
              ...cfg.languages.map((l) => ({ value: l, label: l.toUpperCase() })),
            ]}
          />
          {cfg.encrypted && (
            <Alert tone="info">
              {t(cfg.personalLinks === false ? 'adm.wiz.encryptedSignIn' : 'adm.wiz.encrypted')}
            </Alert>
          )}
        </div>
      )}
      {step === 1 && (
        <div class="wiz-body">
          <p class="muted">{t('adm.wiz.accountsAny')}</p>
          <div class="acct-form">
            {form.fields}
            <Button variant="outline" icon="plus" disabled={!form.account} onClick={add}>
              {t('adm.acct.add')}
            </Button>
          </div>
          {list.length > 0 ? (
            <ul class="listing">
              {list.map((e, i) => (
                <li key={accountKey(e.account) + i}>
                  <AccountLine account={e.account} extra={e.name && <span class="muted"> · {e.name}</span>} />
                  {e.check !== 'idle' && (
                    <Badge
                      tone={
                        e.check === 'found'
                          ? 'success'
                          : e.check === 'missing'
                            ? 'danger'
                            : e.check === 'checking'
                              ? 'secondary'
                              : 'warning'
                      }
                    >
                      {mark[e.check]}
                    </Badge>
                  )}
                  <Button
                    round
                    size="sm"
                    variant="link"
                    icon="trash"
                    label={t('adm.remove', { name: accountLabel(e.account) })}
                    onClick={() => setList(list.filter((_, k) => k !== i))}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p class="muted small">{t('adm.acct.noneYet')}</p>
          )}
        </div>
      )}
      {step === 2 && (
        <div class="wiz-body">
          <p class="muted">{t('adm.wiz.moreLede')}</p>
          <TokenInput
            label={t('adm.people.aliasLabel')}
            values={aliases}
            spaces={false}
            onChange={setAliases}
            hint={t('adm.people.aliasHint')}
            removeLabel={(v) => t('adm.remove', { name: v })}
            placeholder="name@example.com"
          />
        </div>
      )}
      {step === 3 && (
        <div class="wiz-body">
          <dl class="facts">
            <div>
              <dt>{t('adm.people.displayName')}</dt>
              <dd>{entry.name}</dd>
            </div>
            <div>
              <dt>{t('adm.wiz.id')}</dt>
              <dd>
                <code>{entry.id}</code>
              </dd>
            </div>
            <div>
              <dt>{t('adm.people.accounts')}</dt>
              <dd>{list.map((e) => accountLabel(e.account)).join(', ')}</dd>
            </div>
            {aliases.length > 0 && (
              <div>
                <dt>{t('adm.people.aliases')}</dt>
                <dd>{aliases.join(', ')}</dd>
              </div>
            )}
          </dl>
          <p class="muted small">{t('adm.wiz.reviewHint', { path: a.paths.config })}</p>
          <pre class="code" tabIndex={0} aria-label={t('adm.wiz.yaml')}>
            {snippet}
          </pre>
          {list.some((e) => e.check === 'missing') && <Alert tone="warning">{t('adm.wiz.missingWarn')}</Alert>}
          <a class="btn btn-link btn-sm" href={hrefs.admin('changes')} onClick={onClose}>
            {t(a.saving ? 'adm.live.history' : 'adm.people.seeChanges')}
          </a>
        </div>
      )}
    </Modal>
  );
}

/** Joins two people into one. The first keeps its identifier and takes the accounts of the other. */
export function MergeDialog({
  rows,
  configured,
  initial,
  onClose,
}: {
  rows: PersonRow[];
  configured: ReadonlySet<string>;
  initial: { keep?: string; other?: string };
  onClose: () => void;
}) {
  const { t } = useApp();
  const a = useAdmin();
  const [keepId, setKeepId] = useState(initial.keep ?? rows[0]?.id ?? '');
  const [otherId, setOtherId] = useState(initial.other ?? '');
  const keep = rows.find((r) => r.id === keepId);
  const other = rows.find((r) => r.id === otherId);
  const [nameFrom, setNameFrom] = useState<'keep' | 'other'>('keep');
  const opts = rows.map((r) => ({ value: r.id, label: r.name, hint: r.login ? `@${r.login}` : r.id }));
  const same = keepId === otherId;
  const name = nameFrom === 'keep' ? keep?.name : other?.name;
  const merged =
    keep && other && !same
      ? mergeOps(
          keep,
          other,
          configured,
          name,
          a.config.people as
            { id?: string; accounts?: { platform: string; host?: string; login: string }[] }[] | undefined,
        )
      : [];
  const accounts =
    merged[0] && merged[0].k === 'upsert'
      ? ((merged[0].value.accounts as { platform: string; host?: string; login: string }[]) ?? [])
      : [];
  const partial = [keep, other].flatMap((p) =>
    p && !same && !configured.has(p.id) ? p.accounts.filter(partialAccount) : [],
  );
  return (
    <Modal
      title={t('adm.merge.title')}
      lede={t('adm.merge.lede')}
      icon="merge"
      closeLabel={t('ui.close')}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('adm.cancel')}
          </Button>
          <Button
            variant="primary"
            icon="merge"
            disabled={!keep || !other || same}
            onClick={() => {
              a.putMany(merged);
              a.notify(t('adm.merge.done', { a: keep?.name ?? '', b: other?.name ?? '' }), a.undo);
              onClose();
            }}
          >
            {t('adm.merge.confirm')}
          </Button>
        </>
      }
    >
      <div class="wiz-body">
        <SelectField label={t('adm.merge.keep')} value={keepId} onChange={setKeepId} options={opts} />
        <SelectField
          label={t('adm.merge.other')}
          value={otherId}
          onChange={setOtherId}
          options={[{ value: '', label: t('adm.merge.pick') }, ...opts.filter((o) => o.value !== keepId)]}
          error={same && otherId ? t('adm.merge.err.same') : null}
        />
        {keep && other && !same && (
          <>
            <fieldset class="radio-line">
              <legend>{t('adm.merge.name')}</legend>
              <label>
                <input type="radio" name="mname" checked={nameFrom === 'keep'} onChange={() => setNameFrom('keep')} />
                {keep.name}
              </label>
              <label>
                <input type="radio" name="mname" checked={nameFrom === 'other'} onChange={() => setNameFrom('other')} />
                {other.name}
              </label>
            </fieldset>
            <div class="merge-preview" aria-live="polite">
              <p>
                <b>{name}</b> · <code>{keep.id}</code>
              </p>
              <ul class="listing compact">
                {accounts.map((x) => (
                  <li key={accountKey(x)}>
                    <AccountLine account={x} />
                  </li>
                ))}
              </ul>
              {partial.length > 0 && (
                <Alert tone="warning">
                  {t('adm.acct.partial', { accounts: partial.map((x) => x.login).join(', ') })}
                </Alert>
              )}
              <p class="muted small">{t('adm.merge.effect', { other: other.name })}</p>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
