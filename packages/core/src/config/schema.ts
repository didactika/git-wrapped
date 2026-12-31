import '../shared/zodcfg';
import { DEFAULT_ROLLOVER } from '../activity/period';
import { z } from 'zod';
import { LANG_CODE, SAFE_ID, isSafeId } from '../shared/security';
import { ACCOUNT_PLATFORMS, SOURCE_SCHEMAS, accountHostIssue, serverHost } from '../platforms';
import { msg } from '../shared/messages';
import { usesNumericId } from './identity';
import { AnalyticsSchema } from './analytics';
import { SLIDE_SECONDS } from '../story/bundle';
import { NotificationsSchema, NotifySchema } from '../notifications/notifications';
import { DesignSettingSchema } from '../story/designs';
import { AuthSchema, httpsUrl, resolveProviders } from './auth';

/** A day that exists every year, written MM-DD. */
const isMonthDay = (v: string): boolean => {
  const m = /^(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const month = Number(m[1]);
  const day = Number(m[2]);
  return month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(2023, month, 0)).getUTCDate();
};

const GUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/** The `years` keys that choose years, as opposed to those that only speak of designs. */
const choosing = new WeakSet<object>();

/** A module: “path-or-package” or `{ path, options }`. */
const moduleSpec = z.union([
  z.string().trim().min(1).max(300),
  z
    .object({ path: z.string().trim().min(1).max(300), options: z.record(z.string(), z.unknown()).default({}) })
    .strict(),
]);

const account = z
  .object({
    /** Any platform of the catalogue (see `platformCatalog()`). */
    platform: z
      .string()
      .refine((p) => ACCOUNT_PLATFORMS.includes(p), {
        message: msg('account.platform', { platforms: ACCOUNT_PLATFORMS.join(', ') }),
      }),
    /** Server of the account. Required on the platforms that have none of their own (Gitea, Forgejo, Gerrit, Bitbucket Server, Gogs). */
    host: serverHost.optional(),
    login: z.string().min(1).max(200),
    /**
     * GitHub, GitLab and the Gitea family: numeric identifier of the account. Set here, the account is only recognised while the
     * provider gives that same identifier, even if someone else later registers the username.
     */
    id: z
      .union(
        [z.number().int().positive().max(Number.MAX_SAFE_INTEGER), z.string().regex(/^[1-9]\d{0,19}$/)],
        msg('account.idNumber'),
      )
      .transform(String)
      .optional(),
    /**
     * Azure DevOps only and only to sign in to an encrypted instance: tenant (`tid`) and object identifier (`oid`) of the
     * person in Microsoft Entra ID. They are the only data the key service recognises them by, and they are never published.
     */
    tenant: z.string().regex(GUID, msg('account.tenantGuid')).optional(),
    subject: z.string().regex(GUID, msg('account.subjectGuid')).optional(),
  })
  .superRefine((a, ctx) => {
    const issue = accountHostIssue(a.platform, a.host);
    if (issue) ctx.addIssue({ code: 'custom', path: ['host'], message: msg(issue.code, issue.params) });
    if (a.id !== undefined && !usesNumericId(a.platform))
      ctx.addIssue({ code: 'custom', path: ['id'], message: msg('account.idPlatforms') });
    for (const f of ['tenant', 'subject'] as const) {
      if (a[f] !== undefined && a.platform !== 'azure-devops')
        ctx.addIssue({ code: 'custom', path: [f], message: msg('account.onlyAzure') });
    }
    if (a.platform === 'azure-devops' && (a.tenant === undefined) !== (a.subject === undefined)) {
      ctx.addIssue({
        code: 'custom',
        path: [a.tenant === undefined ? 'tenant' : 'subject'],
        message: msg('account.tenantSubject'),
      });
    }
  });
const person = z.object({
  id: z.string().regex(SAFE_ID, msg('id.invalid')).refine(isSafeId, msg('id.dots')),
  name: z.string().min(1).max(200),
  accounts: z.array(account),
  aliases: z.array(z.string().max(200)).optional(),
  lang: z.string().regex(LANG_CODE).optional(),
});

/** A data source: the type decides the rest of the fields (see `PLATFORMS`). */
const source = z.discriminatedUnion(
  'type',
  [
    SOURCE_SCHEMAS.github,
    SOURCE_SCHEMAS.gitlab,
    SOURCE_SCHEMAS.bitbucket,
    SOURCE_SCHEMAS['bitbucket-server'],
    SOURCE_SCHEMAS.gitea,
    SOURCE_SCHEMAS.forgejo,
    SOURCE_SCHEMAS.codeberg,
    SOURCE_SCHEMAS.gogs,
    SOURCE_SCHEMAS['azure-devops'],
    SOURCE_SCHEMAS.sourcehut,
    SOURCE_SCHEMAS.gerrit,
    SOURCE_SCHEMAS.git,
    SOURCE_SCHEMAS['git-remote'],
  ],
  { error: () => msg('source.type', { types: Object.keys(SOURCE_SCHEMAS).join(', ') }) },
);

const calendarYear = z.number().int().min(1970).max(9999);

export const ConfigSchema = z
  .object({
    auth: AuthSchema,
    /** Users (GitHub or GitLab login) with the administrator role. */
    admins: z.array(z.string().min(1)).default([]),
    /** On an encrypted instance, the personal link of a person with an account in `admins` also opens the administration area. */
    admin_by_link: z.boolean().default(false),
    /** With `false`, no personal link exists on an encrypted instance: the only way in is a sign-in provider and the key service. */
    personal_links: z.boolean().default(true),
    title: z.string().max(200).default('Wrapped'),
    languages: z.array(z.string().regex(LANG_CODE, msg('lang.code'))).default(['en', 'es']),
    timezone: z.string().default('UTC'),
    period: z
      .object({
        mode: z
          .enum(['calendar-year', 'rolling-12-months', 'half-year', 'quarter', 'three-years', 'custom'])
          .default('calendar-year'),
        year: z.number().int().optional(),
        start: z.string().refine(isMonthDay, msg('period.start')).optional(),
        months: z.number().int().min(1).max(60).optional(),
        /** With `false`, the site compares nothing with the previous period. */
        compare_previous: z.boolean().default(true),
        /** MM-DD from which, with “calendar-year” and no “year”, the new year is the current one. Until then it is the one that has just ended. */
        rollover: z.string().refine(isMonthDay, msg('period.rollover')).default(DEFAULT_ROLLOVER),
      })
      .prefault({}),
    publish_on: z
      .string()
      .regex(/^\d{2}-\d{2}$/)
      .optional(),
    /** public: public repositories only. all: everything the token can read. */
    visibility: z.enum(['public', 'all']).default('public'),
    /** Confirmation that an unencrypted site may publish what was read from private repositories (names and commit messages). */
    publish_private_data_unencrypted: z.boolean().default(false),
    people_mode: z.enum(['all-contributors', 'list']).default('all-contributors'),
    /**
     * Which years are published (only with “calendar-year”). Without this key, every one of them. A hidden year is in no published
     * file. `open`: the enabled ones; `automatic_from`: from that year on each opens on its generation day; `closed`: never.
     */
    years: z
      .object({
        open: z
          .union([
            z.literal('all'),
            z.array(calendarYear),
            z.object({ last: z.number().int().min(1) }).strict(),
            z.object({ from: calendarYear }).strict(),
          ])
          .optional(),
        automatic_from: calendarYear.optional(),
        closed: z.array(calendarYear).optional(),
        /** The design a year wears, when somebody has chosen it. */
        designs: z.record(z.string().regex(/^\d{4}$/), DesignSettingSchema).optional(),
        /** What the designs of the other years are dealt from. Without it, the identity of the deployment. */
        design_seed: z.string().trim().min(1).max(100).optional(),
      })
      .strict()
      .transform((y) => {
        const chooses = y.open !== undefined || y.automatic_from !== undefined || y.closed !== undefined;
        const looks = Boolean(y.designs || y.design_seed);
        // A key that only speaks of designs hides nothing.
        const out = {
          ...y,
          closed: y.closed ?? [],
          open: y.open ?? (looks && y.automatic_from === undefined && !y.closed?.length ? ('all' as const) : []),
        };
        if (chooses || !looks) choosing.add(out);
        return out;
      })
      .optional(),
    /**
     * Keeps what was computed about each closed year in a folder (relative to the configuration file), so it outlives its sources.
     * Off without this key.
     */
    archive: z
      .object({ dir: z.string().trim().min(1).max(300) })
      .strict()
      .optional(),
    /**
     * Folder (relative to the configuration file) with the settings the administration saves, kept in a store of their own.
     * Their keys win over the ones written here.
     */
    settings: z
      .object({ dir: z.string().trim().min(1).max(300) })
      .strict()
      .optional(),
    /** Where the notices that a year is open are posted. Only in this file: the administration cannot change it. */
    notifications: NotificationsSchema.optional(),
    /** The switch of those notices and the years left out. Off without this key. */
    notify: NotifySchema.optional(),
    /** all: the whole history (several years). period: only the chosen period. */
    history: z.enum(['all', 'period']).default('all'),
    story: z
      .object({
        /** Seconds a normal screen stays; the longer ones keep their proportion to it. */
        slide_seconds: z.number().int().min(SLIDE_SECONDS.min).max(SLIDE_SECONDS.max).default(SLIDE_SECONDS.default),
      })
      .prefault({}),
    /** Own domain for GitHub Pages (writes the CNAME file). */
    domain: serverHost.optional(),
    /** Public address of the site, for the preview of a shared link. With “domain” it is not needed. */
    url: httpsUrl.optional(),
    sources: z.array(source).default([]),
    people: z.array(person).default([]),
    exclude: z.array(z.string()).default([]),
    /** YAML file with badges, archetypes and modifiers of your own. */
    rules: z.string().optional(),
    /** Modules that extend the engine: path of a folder or file of the repository, or name of a package. With options of the module if needed. */
    modules: z.array(moduleSpec).max(16).default([]),
    encrypt: z.boolean().default(false),
    /** The whole site is synthetic (demonstration banner). */
    demo: z.boolean().default(false),
    /** Adds a fictional person (“demo user”) to an instance with real data. */
    demo_user: z.boolean().default(false),
    /** Optional export to a database (see `git-wrapped export`). The site does not use it. */
    analytics: AnalyticsSchema.optional(),
  })
  .superRefine((c, ctx) => {
    if (c.visibility === 'all' && !c.encrypt && !c.publish_private_data_unencrypted) {
      ctx.addIssue({
        code: 'custom',
        path: ['publish_private_data_unencrypted'],
        message: msg('visibility.publicData'),
      });
    }
    if (!c.personal_links) {
      if (c.admin_by_link) ctx.addIssue({ code: 'custom', path: ['admin_by_link'], message: msg('links.adminByLink') });
      if (c.encrypt && !(c.auth.key_proxy && resolveProviders(c.auth).length))
        ctx.addIssue({ code: 'custom', path: ['personal_links'], message: msg('links.noSignIn') });
    }
    if (c.notifications && c.period.mode !== 'calendar-year')
      ctx.addIssue({ code: 'custom', path: ['notifications'], message: msg('notify.mode') });
    if (c.years && choosing.has(c.years) && c.period.mode !== 'calendar-year')
      ctx.addIssue({ code: 'custom', path: ['years'], message: msg('years.mode') });
    if (c.archive && (c.period.mode !== 'calendar-year' || c.history !== 'all'))
      ctx.addIssue({ code: 'custom', path: ['archive'], message: msg('archive.mode') });
    const { open, closed } = c.years ?? {};
    if (Array.isArray(open) && open.some((y) => closed?.includes(y)))
      ctx.addIssue({ code: 'custom', path: ['years', 'closed'], message: msg('years.both') });
  });

export type WrappedConfig = z.infer<typeof ConfigSchema>;
/** A data source of the configuration, and that of a given type. */
export type Source = WrappedConfig['sources'][number];
export type SourceOf<T extends Source['type']> = Extract<Source, { type: T }>;
