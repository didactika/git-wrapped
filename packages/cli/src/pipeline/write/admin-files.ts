import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { credentialEnvNames, deriveKey, encryptJSON, secretsFromEnv, totalsOf } from '@git-wrapped/core';
import { workerAccounts } from '../../access/auth';
import { credentialReport } from '../../access/credentials';
import { shareableText, writeAdminArea, type AdminKey } from '../../site/admin-area';
import { slug } from './keys';
import type { PeopleWritten, SiteContext } from './write-site.types';

/** What only some can read: the accounts of the key service, the administration area and the state of the credentials. */
export async function writeAdminFiles(
  ctx: SiteContext,
  people: PeopleWritten,
  yearPeople: { year: number; people: number }[],
) {
  const { o, data, files, master, domain, synced, providers, known, who, designs, tokens } = ctx;
  const { cfg, now, log } = o;
  const { index, summary, workerPeople, linkAdmins, adminStats, sizes } = people;
  // What the key service will give each account: its file, its key and whether that account administers.
  const worker = cfg.encrypt
    ? workerAccounts(workerPeople, cfg.admins, { known, providers, identify: who })
    : undefined;
  // Which credentials exist and which fail is only read by administrators.
  const report = o.statuses?.length ? credentialReport(o.statuses, now) : undefined;
  /** Keys of the administrators without a Wrapped, by their account in the key service. */
  const adminOnly: Record<string, AdminKey> = {};
  let dataKey: string | undefined;
  if (worker && cfg.admins.length) {
    for (const [name, a] of Object.entries(worker.accounts)) {
      if (!a.admin || a.file) continue;
      const own = {
        file: slug(`${domain}admin:${name}${master}`),
        key: await deriveKey(master, `${domain}admin:${name}`),
      };
      adminOnly[name] = own;
      Object.assign(a, own);
      // Their file opens like any other and says there is no Wrapped in it. It is padded to the size of a usual one.
      const empty = {
        v: 2,
        id: '',
        name: '',
        current: null,
        years: [],
        next: null,
        totals: totalsOf([]),
        noWrapped: true,
        pad: '',
      };
      const usual = [...sizes].sort((x, y) => x - y)[Math.floor(sizes.length / 2)] ?? 0;
      empty.pad = 'x'.repeat(Math.max(0, usual - Buffer.byteLength(JSON.stringify(empty))));
      writeFileSync(join(data, 'people', `${own.file}.enc`), await encryptJSON(empty, own.key, own.file));
      files.push(`data/people/${own.file}.enc`);
    }
    const admins = [
      ...Object.values(worker.accounts).flatMap((a) =>
        a.admin && a.file && a.key ? [{ file: a.file, key: a.key }] : [],
      ),
      ...linkAdmins.map(({ file, key }) => ({ file, key })),
    ];
    const secrets = [
      ...secretsFromEnv(o.env, credentialEnvNames(cfg.sources)),
      master,
      ...(o.secrets ?? []),
      ...tokens.minted,
    ];
    const shared = (text: string | null | undefined, what: string): string | null => {
      if (text === null || text === undefined) return null;
      const ok = shareableText(text, secrets);
      if (ok === null)
        log(
          `warning: the ${what} file seems to hold a credential, so the administration does not carry it: keep credentials in environment variables`,
        );
      return ok;
    };
    dataKey = await writeAdminArea(data, {
      admins: [...new Map(admins.map((a) => [a.file, a])).values()],
      others: [...workerPeople.map((p) => p.file), ...Object.values(adminOnly).map((a) => a.file)],
      report,
      site: {
        v: 1,
        index,
        summary,
        years: yearPeople,
        designs,
        ...(synced ? { archive: synced.state } : {}),
        config: shared(o.texts?.config, 'configuration'),
        rules: shared(o.texts?.rules, 'rules'),
      },
      stats: adminStats,
    });
  }
  if (report && !worker) writeFileSync(join(data, 'credentials.json'), JSON.stringify(report));
  if (!cfg.encrypt) {
    writeFileSync(join(data, 'index.json'), JSON.stringify(index));
    writeFileSync(join(data, 'summary.json'), JSON.stringify(summary));
  }
  return { worker, adminOnly, dataKey };
}
