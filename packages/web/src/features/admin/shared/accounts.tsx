/* The accounts of a person as they are shown in the lists: each one a link to its profile when the platform has one. */
import type { ComponentChildren } from 'preact';
import { accountLabel, accountTitle } from '../people/people';
import { accountPlatformName, adminProfile, profileUrl } from './platforms';
import { visibleProviders } from '../../auth/providers';
import { useApp } from '../../../app/ctx';
import { Icon, platformIcon } from '../../../ui/icons';
import type { IndexAccount } from '../../../data/site.types';
import { useAdmin } from './state';

/** A link to a profile that opens in a new tab and says so. */
export function ProfileLink({
  url,
  name,
  platform,
  title,
  class: cls,
  children,
}: {
  url: string;
  name: string;
  platform: string;
  title?: string;
  class?: string;
  children: ComponentChildren;
}) {
  const { t } = useApp();
  return (
    <a
      class={cls}
      data-region="profile"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      aria-label={t('adm.acct.openProfile', { login: name, platform })}
    >
      {children}
      <Icon name="external" size={12} class="ext" />
    </a>
  );
}

export function useProfile(account: IndexAccount) {
  const { locale } = useApp();
  const a = useAdmin();
  return {
    url: profileUrl(account, a.config),
    label: accountLabel(account),
    platform: accountPlatformName(account.platform, locale),
    title: accountTitle(account, locale),
  };
}

/** An account in a cell of a table or at the head of a panel. One without a known profile is plain text and does not look like a link. */
export function AccountChip({ account }: { account: IndexAccount }) {
  const { url, label, platform, title } = useProfile(account);
  const body = (
    <>
      <Icon name={platformIcon(account.platform)} size={14} />
      <span class="account-text">{label}</span>
    </>
  );
  return url ? (
    <ProfileLink url={url} name={label} platform={platform} title={title} class="badge badge-secondary account">
      {body}
    </ProfileLink>
  ) : (
    <span class="account account-plain" title={title}>
      {body}
    </span>
  );
}

/** Icon, login (with its server when it is not the usual one) and platform, so that two accounts are never taken for one another. */
export function AccountLine({ account, extra }: { account: IndexAccount; extra?: ComponentChildren }) {
  const { url, label, platform, title } = useProfile(account);
  return (
    <>
      <Icon name={platformIcon(account.platform)} size={18} />
      <span class="grow acct-line" title={title}>
        {url ? (
          <ProfileLink url={url} name={label} platform={platform} title={title} class="account-name">
            <b>{label}</b>
          </ProfileLink>
        ) : (
          <b>{label}</b>
        )}
        {extra}
        <small class="muted">{platform}</small>
      </span>
    </>
  );
}

/** The name of an administrator, linked to the profile when the entry says which account it is. */
export function AdminName({ entry }: { entry: string }) {
  const { cfg } = useApp();
  const profile = adminProfile(entry, visibleProviders(cfg.auth));
  return profile ? (
    <ProfileLink url={profile.url} name={entry} platform={profile.platform} class="account-name">
      <b>{entry}</b>
    </ProfileLink>
  ) : (
    <b>{entry}</b>
  );
}
