import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { assertKey, maskEmails, randomKey } from '@git-wrapped/core';
import { accountSecrets, type workerAccounts } from '../../access/auth';
import type { AdminKey } from '../../site/admin-area';
import type { Log } from '../pipeline.types';
import type { PeopleWritten } from './write-site.types';

/** Opaque name of a file, derived from what it holds and the master key. */
export const slug = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);

/** Master secret: the one in WRAPPED_MASTER_KEY (at least 256 bits) or a new random one. */
export function masterKey(v: string | undefined, links: boolean, log: Log): string {
  if (!v) {
    log(
      `warning: WRAPPED_MASTER_KEY is missing: a random master key that is not kept is used, so keys${links ? ' and personal links' : ''} change on every build. Create the variable once with “node -p "require('crypto').randomBytes(32).toString('base64url')"” and store it as a secret.`,
    );
    return randomKey();
  }
  assertKey(v, 'WRAPPED_MASTER_KEY');
  return v;
}

/** A file with keys: only its owner can read it (also if it already existed). */
function writePrivate(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value, null, 2), { mode: 0o600 });
  chmodSync(path, 0o600);
}

/** The keys file and the accounts of the key service: beside each other, outside the site. */
export function writeKeyFiles(
  keysOut: string,
  worker: ReturnType<typeof workerAccounts>,
  people: Pick<PeopleWritten, 'keys' | 'workerPeople'>,
  adminOnly: Record<string, AdminKey>,
  log: Log,
): void {
  const { keys, workerPeople } = people;
  mkdirSync(dirname(keysOut), { recursive: true });
  writePrivate(keysOut, { people: keys, ...(Object.keys(adminOnly).length ? { admins: adminOnly } : {}) });
  log(`personal keys written to ${keysOut} (not published)`);
  const accountsFile = join(dirname(keysOut), 'worker-accounts.json');
  const { accounts, unresolved } = worker;
  writePrivate(accountsFile, accounts);
  // The same map as the secrets of a Worker, ready for `wrangler secret bulk`.
  writePrivate(join(dirname(keysOut), 'worker-secrets.json'), accountSecrets(Object.entries(accounts)));
  for (const a of unresolved)
    log(
      `warning: the key service cannot recognise the administrator “${maskEmails(a)}”: add their account in “people” (in Azure DevOps, with “tenant” and “subject”)`,
    );
  log(`accounts for the key Worker written to ${accountsFile} (not published)`);
  for (const p of workerPeople) {
    for (const a of p.accounts) {
      if (a.platform === 'azure-devops' && !(a.tenant && a.subject))
        log(
          `warning: the Azure DevOps account “${maskEmails(a.login)}” has no “tenant” and “subject”: it will not get its key when signing in`,
        );
    }
  }
}
