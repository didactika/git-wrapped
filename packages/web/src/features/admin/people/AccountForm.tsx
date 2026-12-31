/* The form of one account of a person, for any platform of the catalogue. */
import {
  PLATFORMS,
  defaultHostOf,
  isPlatformId,
  normalizeHost,
  type AccountFormat,
  type PlatformId,
} from '@git-wrapped/core';
import { useState } from 'preact/hooks';
import { accountKey, accountOwner, parseAccount } from './people';
import { ACCOUNT_PLATFORM_LIST, accountPlatformName, knownHosts, localized } from '../shared/platforms';
import { useApp } from '../../../app/ctx';
import { platformIcon } from '../../../ui/icons';
import { SelectField, TextField } from '../../../ui/inputs';
import type { IndexAccount } from '../../../data/site.types';
import { useAdmin } from '../shared/state';
import type { NewAccount } from './AccountForm.types';

type Owner = { id: string; name: string; accounts: IndexAccount[] };

/** A server name, with the ones the configuration already uses offered as buttons. */
export function HostField(p: {
  label: string;
  value: string;
  onInput: (v: string) => void;
  hosts: string[];
  error?: string | null;
  hint?: string;
  placeholder?: string;
  ok?: boolean;
}) {
  const { t } = useApp();
  return (
    <div class="host-field">
      <TextField
        label={p.label}
        value={p.value}
        onInput={p.onInput}
        error={p.error}
        ok={p.ok}
        hint={p.hint}
        placeholder={p.placeholder ?? 'git.example.com'}
        mono
      />
      {p.hosts.length > 0 && (
        <div class="chips" role="group" aria-label={t('adm.acct.known')}>
          {p.hosts.map((h) => (
            <button
              type="button"
              key={h}
              class="chip"
              aria-pressed={normalizeHost(p.value) === h}
              onClick={() => p.onInput(h)}
            >
              {h}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * The fields of a new account and what they give: `account` is set only when it can be added. `others` are every person that
 * exists and `mine` the accounts the person already has.
 */
export function useAccountForm(others: readonly Owner[], mine: readonly IndexAccount[]) {
  const { t, locale } = useApp();
  const a = useAdmin();
  const [platform, setPlatform] = useState<string>(() => {
    const used = ((a.config.sources as { type?: string }[] | undefined) ?? []).map((s) => String(s?.type));
    return used.find((x) => isPlatformId(x) && PLATFORMS[x].account) ?? (ACCOUNT_PLATFORM_LIST[0] as { id: string }).id;
  });
  const [host, setHost] = useState('');
  const [login, setLogin] = useState('');
  const [ids, setIds] = useState<{ tenant?: string; subject?: string }>({});
  const format = PLATFORMS[platform as PlatformId].account as AccountFormat;
  const parsed = login.trim() ? parseAccount(login, platform, host) : null;
  const owner = parsed?.ok ? accountOwner(others, parsed.account) : null;
  const dupe = parsed?.ok ? mine.some((x) => accountKey(x) === accountKey(parsed.account)) : false;
  const hostError =
    parsed && !parsed.ok && (parsed.reason === 'host' || parsed.reason === 'hostRequired')
      ? t(`adm.acct.err.${parsed.reason}`)
      : null;
  const loginError =
    parsed && !parsed.ok && !hostError
      ? t(`adm.acct.err.${parsed.reason}`)
      : dupe
        ? t('adm.acct.err.dupe')
        : owner
          ? t('adm.acct.err.owner', { name: owner.name })
          : null;

  const identity = format.identity ?? [];
  const filled = identity.filter((f) => ids[f.name]?.trim());
  const identityError = (name: 'tenant' | 'subject', pattern: string): string | null => {
    const v = ids[name]?.trim() ?? '';
    if (v) return new RegExp(pattern).test(v) ? null : t('adm.acct.err.guid');
    return filled.length ? t('adm.acct.err.both') : null;
  };
  const identityBad = identity.some((f) => identityError(f.name, f.pattern));

  const account: NewAccount | null =
    parsed?.ok && !hostError && !loginError && !identityBad
      ? { ...parsed.account, ...Object.fromEntries(filled.map((f) => [f.name, (ids[f.name] as string).trim()])) }
      : null;
  const reset = () => {
    setLogin('');
    setIds({});
  };
  const usual = defaultHostOf(platform);

  const fields = (
    <>
      <SelectField
        label={t('adm.acct.platform')}
        value={platform}
        onChange={(v) => {
          setPlatform(v);
          setHost('');
          reset();
        }}
        options={ACCOUNT_PLATFORM_LIST.map((p) => ({
          value: p.id as string,
          label: accountPlatformName(p.id, locale),
          icon: platformIcon(p.id),
        }))}
      />
      {format.host !== 'none' && (
        <HostField
          label={t('adm.acct.server')}
          value={host}
          onInput={setHost}
          error={hostError}
          placeholder={usual || undefined}
          hint={usual ? t('adm.acct.serverDefault', { host: usual }) : t('adm.acct.serverHint')}
          hosts={knownHosts(
            platform,
            a.config,
            others.flatMap((p) => p.accounts),
          )}
        />
      )}
      <TextField
        label={localized(format.label, locale)}
        value={login}
        onInput={setLogin}
        error={loginError}
        ok={!!account}
        mono
        placeholder={format.placeholder}
        hint={localized(format.hint, locale)}
      />
      {identity.length > 0 && (
        <>
          {identity.map((f) => (
            <TextField
              key={f.name}
              label={localized(f.label, locale)}
              value={ids[f.name] ?? ''}
              onInput={(v) => setIds({ ...ids, [f.name]: v })}
              error={identityError(f.name, f.pattern)}
              mono
            />
          ))}
          {format.identityHint && <p class="form-hint">{localized(format.identityHint, locale)}</p>}
        </>
      )}
    </>
  );
  return { fields, account, reset, format };
}
