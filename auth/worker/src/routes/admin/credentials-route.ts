import {
  MAX_CREDENTIAL_BYTES,
  isBinding,
  readPublicKey,
  seal,
  type PublicKey,
  type SealedCredential,
} from '../../../../../packages/core/src/sealed';
import type { Caller } from '../../services/caller.types';
import type { AdminContext } from './admin.types';

/** What is said of a saved credential: never anything of its value. */
const summary = ({ name, saved, kid }: SealedCredential) => ({ name, saved, keyId: kid });

/** The value as a build will use it: one line without its final break, or the lines of a key, each one ended. */
function normalise(value: string): string {
  const unix = value.replace(/\r\n?/g, '\n');
  let end = unix.length;
  while (end > 0 && unix[end - 1] === '\n') end--;
  const body = unix.slice(0, end);
  return body.includes('\n') ? `${body}\n` : body;
}

export async function credentialRoute(path: string, ctx: AdminContext, caller: Caller): Promise<Response> {
  // Listing without a key is no failure: the page asks it to know whether to offer anything.
  const list = path === '/admin/credentials';
  const off = () =>
    list ? ctx.reply({ enabled: false, entries: [] }) : ctx.reply({ error: 'credentials_not_configured' }, 501);
  let to: PublicKey;
  try {
    if (!ctx.publicKey) return off();
    to = await readPublicKey(ctx.publicKey);
  } catch {
    console.error('CREDENTIALS_PUBLIC_KEY is not a public key: create the pair with “git-wrapped credentials keys”.');
    return off();
  }
  if (list) return ctx.reply({ enabled: true, keyId: to.kid, entries: (await ctx.store.credentials()).map(summary) });

  const body = await ctx.body();
  if (!body) return ctx.reply({ error: 'invalid_request' }, 400);
  if (path === '/admin/credentials/remove') {
    const found = (await ctx.store.credentials()).find((c) => c.name === body.name);
    if (!found) return ctx.reply({ error: 'unknown_credential' }, 404);
    await ctx.store.removeCredential(found.name, `${found.name} removed (by ${caller.account})`);
    return ctx.reply({ name: found.name });
  }
  const binding = { name: body.name, type: body.type, host: body.host };
  if (!isBinding(binding)) return ctx.reply({ error: 'not_storable' }, 400);
  const value = typeof body.value === 'string' ? normalise(body.value) : '';
  if (!value || value.includes('\0') || new TextEncoder().encode(value).length > MAX_CREDENTIAL_BYTES)
    return ctx.reply({ error: 'invalid_value' }, 400);
  const sealed = await seal(value, to, binding, new Date(ctx.now));
  await ctx.store.putCredential(sealed, `${sealed.name} saved (by ${caller.account})`);
  return ctx.reply(summary(sealed));
}
