/**
 * git-wrapped sign-in service.
 *
 * It only uses web APIs (fetch, Request, Response, URL): the same logic runs as a Cloudflare Worker (`index.ts`)
 * and as a Node server in a container (`server.ts`). It keeps nothing of its own and logs no tokens. Its tasks:
 *   POST /github/token  exchanges the OAuth code of the GitHub App (needs its client secret).
 *   POST /oauth/token   exchanges the code of Gitea, Forgejo, Codeberg (PKCE) or Bitbucket Cloud (with a secret).
 *   POST /github/revoke revokes a GitHub App token when signing out.
 *   POST /key           hands the personal key of an encrypted instance to whoever proves who they are.
 *   /admin/*            saves the settings of the administration in their store, if one is configured (see `routes/admin/`): the
 *                       repository of `SETTINGS_REPOSITORY` or, in the container, the one `server.ts` passes.
 *   GET /health/settings  says whether that store can be read, and nothing of what it holds.
 */

import { handle } from './app';
import type { Env } from './env.types';

export { handle } from './app';
export type { HandleOptions } from './app.types';
export type { Env } from './env.types';
export { forgetHealth } from './routes/settings-health';

export default {
  fetch: (req: Request, env: Env): Promise<Response> =>
    handle(req, env, { ip: req.headers.get('CF-Connecting-IP') ?? undefined }),
};
