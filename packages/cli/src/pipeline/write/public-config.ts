import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_ROLLOVER,
  deploymentOf,
  maskEmails,
  noticeLinks,
  type ResolvedPeriod,
  type WrappedConfig,
  type YearsRule,
} from '@git-wrapped/core';
import { accountsWithoutRole, adminIdentities, publicAuth } from '../../access/auth';
import { repoInfo } from '../../site/repo-info';
import { publicAdmins } from '../people';
import type { PeopleWritten, SiteContext } from './write-site.types';

/** Whether everything the build reads is public. A repository read from a path or an address may be private whatever «visibility» says. */
export const onlyPublic = (cfg: WrappedConfig): boolean =>
  cfg.visibility === 'public' && !cfg.sources.some((s) => s.type === 'git' || s.type === 'git-remote');

/** `data/config.json`, the only file everyone reads, and the warnings about who will be able to enter. */
export async function writePublicConfig(
  ctx: SiteContext,
  people: PeopleWritten,
  o2: { period: ResolvedPeriod; rule: YearsRule | undefined; published: Record<string, unknown> },
): Promise<void> {
  const { o, data, shown, synced, providers, known, who } = ctx;
  const { cfg, now, log } = o;
  const { index, linkAdmins, previews } = people;
  const { period, rule, published } = o2;
  const demoMode = cfg.demo;
  if (shown && !cfg.encrypt && cfg.admins.length)
    log('“years”: an instance that is not encrypted has no preview of the hidden years');
  if (previews) log(`previews of hidden years written for the administrators: ${previews}`);
  const pub = {
    v: 1,
    title: cfg.title,
    languages: cfg.languages,
    timezone: cfg.timezone,
    period: period.label,
    publishOn: cfg.publish_on ?? null,
    encrypted: cfg.encrypt,
    demo: demoMode,
    generatedAt: now.toISOString(),
    people: index.length,
    slideSeconds: cfg.story.slide_seconds,
    demoId: o.demoId ?? null,
    ...repoInfo(o.env),
    deployment: deploymentOf(o.env),
    // The store is behind the sign-in service, which knows the administrators of encrypted instances.
    ...(cfg.settings && cfg.encrypt && cfg.auth.key_proxy ? { settingsStore: true } : {}),
    // Next to the example person there is real activity: it can only be called “public” if nothing private was read.
    ...(cfg.demo_user && !demoMode && onlyPublic(cfg) ? { publicData: true } : {}),
    ...(cfg.period.compare_previous ? {} : { comparePrevious: false }),
    ...(cfg.encrypt && !cfg.personal_links ? { personalLinks: false } : {}),
    // The web recomputes in the browser with the same rule; the day only needs telling when it is not the usual one.
    ...(cfg.period.rollover !== DEFAULT_ROLLOVER ? { rollover: cfg.period.rollover } : {}),
    // The update in the browser leaves the hidden years out by the same rule.
    ...(rule ? { years: rule } : {}),
  };
  Object.assign(pub, { designs: published });
  // Which years are archived. An open site says it of the published ones only.
  const notices = demoMode ? [] : noticeLinks(cfg, o.env.GITHUB_REPOSITORY);
  if (notices.length) Object.assign(pub, { notices });
  if (synced && !cfg.encrypt) Object.assign(pub, { archive: synced.state.filter((s) => !shown || shown(s.year)) });
  if (!publicAuth(cfg).providers?.length && !demoMode && !cfg.demo_user) {
    log(
      cfg.encrypt
        ? 'warning: there are no sign-in providers in “auth.providers”: the site is only entered with the personal link'
        : 'warning: there are no sign-in providers in “auth.providers”: nobody will be able to enter the site',
    );
  }
  // An encrypted site names nobody: there only the key service grants the administrator role.
  Object.assign(pub, { auth: publicAuth(cfg), admins: cfg.encrypt ? [] : publicAdmins(cfg.admins) });
  if (!cfg.encrypt && who) {
    const adminIds = await adminIdentities(cfg.admins, who, { known, providers });
    if (Object.keys(adminIds).length) Object.assign(pub, { adminIds });
  }
  // In the build log only: none of this is published.
  const roleless = accountsWithoutRole(
    o.assembled.filter((a) => a.person.id !== 'demo').map((a) => a.person),
    cfg.admins,
  );
  if (roleless.length)
    log(
      `warning: the administrator role belongs to each account written in “admins”, not to the person; other accounts of an administrator do not have it: ${roleless.map((x) => `“${maskEmails(x)}”`).join(', ')}. Add them to “admins” if they must administer too`,
    );
  if (cfg.admin_by_link && !cfg.encrypt) log('warning: “admin_by_link” has no effect without “encrypt: true”');
  else if (cfg.admin_by_link && !linkAdmins.length)
    log('warning: “admin_by_link” is on, but no person with a Wrapped has an account in “admins”');
  else if (linkAdmins.length)
    log(
      `warning: “admin_by_link” is on: the personal link also opens the administration area for: ${linkAdmins.map((x) => `“${x.id}”`).join(', ')}. Whoever holds one of these links is an administrator`,
    );
  if (cfg.encrypt && cfg.admins.length && !cfg.auth.key_proxy && !linkAdmins.length)
    log(
      'warning: there are “admins” in an encrypted instance without “auth.key_proxy”: nobody will be able to enter the administration',
    );
  if (cfg.encrypt && !cfg.personal_links)
    log(
      '“personal_links” is off: no personal link exists, and the keys are not those of a site with links, so the key service needs the worker-accounts.json of a build with this setting',
    );
  if (cfg.settings && !(cfg.encrypt && cfg.auth.key_proxy))
    log(
      'warning: saving from the administration needs “encrypt: true” and “auth.key_proxy”: with “settings” alone the saved values are only read by the build',
    );
  writeFileSync(join(data, 'config.json'), JSON.stringify(pub));
}
