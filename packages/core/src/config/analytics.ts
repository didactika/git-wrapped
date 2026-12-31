import { z } from 'zod';
import { ENV_NAME, SAFE_ID, isSafeId } from '../shared/security';
import { msg } from '../shared/messages';

/** Engines the data can be exported to. The first one is the recommended one. */
export const ANALYTICS_ENGINES = ['neo4j', 'mongodb', 'mysql', 'postgresql'] as const;
export type AnalyticsEngine = (typeof ANALYTICS_ENGINES)[number];

const env = z.string().regex(ENV_NAME, msg('name.env'));

/** Optional export to a database (`git-wrapped export`). Only variable names go here, never credentials. */
export const AnalyticsSchema = z
  .object({
    /** Default engine; `--to` replaces it. */
    engine: z.enum(ANALYTICS_ENGINES).optional(),
    /** Name of this instance inside the database: only the data that carry this name are changed or deleted. */
    instance: z
      .string({ error: msg('analytics.instance') })
      .regex(SAFE_ID, msg('id.invalid'))
      .refine(isSafeId, msg('id.dots')),
    url_env: env.default('ANALYTICS_URL'),
    user_env: env.default('ANALYTICS_USER'),
    password_env: env.default('ANALYTICS_PASSWORD'),
    /** Also stores the text of the commit messages. */
    commit_messages: z.boolean().default(false),
    /** Servers (besides this machine) that may be reached without encryption or without checking the certificate. */
    allow_plaintext_to_hosts: z.array(z.string().min(1).max(253)).default([]),
    /** With `encrypt: true` the database keeps the data readable: it has to be asked for here. */
    export_readable_data_of_encrypted_instance: z.boolean().default(false),
  })
  .strict();

export type AnalyticsConfig = z.infer<typeof AnalyticsSchema>;
