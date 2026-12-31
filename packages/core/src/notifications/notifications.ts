/**
 * Notices that the Wrapped of a year is open. `notifications` (only in the repository) says where they are posted and `notify`
 * (also editable in the administration) switches them on; both are needed, and neither is there by default. A person opts in by
 * subscribing to the issue of the year on the platform, which is where that choice is kept.
 */
import '../shared/zodcfg';
import { z } from 'zod';
import { MESSAGE_LANGS, type MessageLang } from '../shared/dictionary';
import { msg, renderMessage } from '../shared/messages';
import { serverHost } from '../platforms';
import { dayOf } from '../activity/period';
import { opensOn, yearAvailable } from '../story/years';
import type { YearsRule } from '../story/years.types';

const envName = z.string().regex(/^[A-Z_][A-Z0-9_]{0,99}$/);
/** The address that is announced: nothing in it can carry a key or a password. */
const siteUrl = z
  .string()
  .max(300)
  .refine((u) => {
    try {
      const x = new URL(u);
      return x.protocol === 'https:' && !x.username && !x.password && !/[?#\s]/.test(u);
    } catch {
      return false;
    }
  }, msg('notify.siteUrl'));

const channel = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('github-issue'),
      /** “owner/name”; by default, the repository of the workflow. */ repository: z
        .string()
        .regex(/^[\w.-]+\/[\w.-]+$/)
        .optional(),
      token_env: envName.default('GITHUB_TOKEN'),
    })
    .strict(),
  z
    .object({
      type: z.literal('gitlab-issue'),
      host: serverHost.default('gitlab.com'),
      project: z.string().regex(/^[\w.-]+(\/[\w.-]+)+$/),
      token_env: envName.default('GITLAB_NOTIFY_TOKEN'),
    })
    .strict(),
  z.object({ type: z.literal('webhook'), url_env: envName.default('WRAPPED_WEBHOOK_URL') }).strict(),
]);
export type NotificationChannel = z.infer<typeof channel>;

export const NotificationsSchema = z
  .object({ site_url: siteUrl, channels: z.array(channel).min(1).max(3) })
  .strict()
  .superRefine((n, ctx) => {
    const types = n.channels.map((c) => c.type);
    if (new Set(types).size !== types.length)
      ctx.addIssue({ code: 'custom', path: ['channels'], message: msg('notify.duplicate') });
    // What was already sent is written on an issue: a webhook has nowhere of its own to keep it.
    if (types.every((t) => t === 'webhook'))
      ctx.addIssue({ code: 'custom', path: ['channels'], message: msg('notify.ledger') });
  });

export const NotifySchema = z
  .object({
    enabled: z.boolean().default(false),
    /** Years that are not announced. */
    except_years: z.array(z.number().int().min(1970).max(9999)).max(100).default([]),
  })
  .strict();

export interface NotifyConfig {
  timezone: string;
  publish_on?: string;
  period: { rollover: string };
  years?: { open: YearsRule['open']; automatic_from?: number; closed: number[] };
  notify?: z.infer<typeof NotifySchema>;
}

const context = (c: NotifyConfig, now: Date) => ({
  now,
  timezone: c.timezone,
  publishOn: c.publish_on,
  rollover: c.period.rollover,
});

/** Whether the Wrapped of a year is open. Without “years” every year is published, and it opens on its generation day. */
export function yearIsOpen(c: NotifyConfig, year: number, now: Date): boolean {
  if (c.years)
    return yearAvailable(
      { open: c.years.open, automaticFrom: c.years.automatic_from, closed: c.years.closed },
      year,
      context(c, now),
    );
  return dayOf(now.toISOString(), c.timezone) >= opensOn(year, context(c, now));
}

export const yearIsAnnounced = (c: NotifyConfig, year: number): boolean =>
  !c.notify?.except_years.includes(year) && !c.years?.closed.includes(year);

/** How many days after its opening day a year can still be announced. */
export const NOTICE_DAYS = 7;

/**
 * Whether the notice of a year goes out now: it is open and its opening day is not more than `NOTICE_DAYS` ago. A year that
 * opened while the notices were off is therefore not announced long after, when they are switched on.
 */
export function noticeIsDue(c: NotifyConfig, year: number, now: Date): boolean {
  if (!yearIsAnnounced(c, year) || !yearIsOpen(c, year, now)) return false;
  const last = new Date(`${opensOn(year, context(c, now))}T00:00:00Z`);
  last.setUTCDate(last.getUTCDate() + NOTICE_DAYS);
  return dayOf(now.toISOString(), c.timezone) <= last.toISOString().slice(0, 10);
}

/**
 * The years that get an issue to subscribe to: still closed and with their day ahead. A year that is already open when the
 * notices are switched on never gets one, so it is never announced.
 */
export function yearsToWaitFor(c: NotifyConfig, now: Date): number[] {
  const today = dayOf(now.toISOString(), c.timezone);
  const current = Number(today.slice(0, 4));
  return [current - 1, current].filter(
    (y) => yearIsAnnounced(c, y) && !yearIsOpen(c, y, now) && today < opensOn(y, context(c, now)),
  );
}

/** What is posted, in the languages of the instance that have a text. Nothing but the year and the address of the site. */
export function noticeText(
  languages: readonly string[],
  year: number,
  url: string,
): { title: string; body: string; open: string } {
  const known = languages.flatMap((l) => MESSAGE_LANGS.filter((m) => m === l));
  const list: MessageLang[] = known.length ? known : ['en'];
  const all = (code: 'notice.body' | 'notice.open') => list.map((l) => renderMessage(code, { year, url }, l));
  return {
    title: renderMessage('notice.title', { year }, list[0]),
    body: all('notice.body').join('\n\n'),
    open: all('notice.open').join('\n'),
  };
}

export interface NoticeLink {
  platform: 'github' | 'gitlab';
  name: string;
  url: string;
}

/** Where the issues are, for the page of a person: nothing while the notices are off. */
export function noticeLinks(
  c: { notify?: { enabled: boolean }; notifications?: { channels: NotificationChannel[] } },
  repository?: string,
): NoticeLink[] {
  if (!c.notify?.enabled) return [];
  return (c.notifications?.channels ?? []).flatMap((ch): NoticeLink[] => {
    if (ch.type === 'github-issue') {
      const name = ch.repository ?? repository;
      return name
        ? [{ platform: 'github', name, url: `https://github.com/${name}/issues?q=is%3Aissue+in%3Atitle+Wrapped` }]
        : [];
    }
    return ch.type === 'gitlab-issue'
      ? [
          {
            platform: 'gitlab',
            name: `${ch.host}/${ch.project}`,
            url: `https://${ch.host}/${ch.project}/-/issues?search=Wrapped&state=all`,
          },
        ]
      : [];
  });
}
