# Sign-in Worker

This service lets a person sign in with GitHub or GitLab to a git-wrapped site. It does two jobs and stores nothing:

| Route                  | What it is for                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /github/token`   | Exchanges the GitHub OAuth code for a token. GitHub demands the application's secret, which cannot live in the browser.                                                                                                                                                                                                                                                                    |
| `POST /key`            | On an encrypted instance, hands each person their file and personal key after checking who they are. With GitHub it only accepts tokens issued to the configured GitHub App (checked with its client ID and secret) and rejects the rest with `401`.                                                                                                                                       |
| `POST /oauth/token`    | Exchanges the code of Gitea, Forgejo and Codeberg (PKCE, only on the servers in `GITEA_HOSTS`) or of Bitbucket Cloud (`BITBUCKET_CLIENT_ID` and `BITBUCKET_CLIENT_SECRET`). To hand out Azure DevOps keys, `/key` demands `AZURE_CLIENT_ID` and `AZURE_TENANTS` (GUIDs) and identifies the person by `tid` and `oid`; GitLab and Gitea keys demand the server written as `host=client_id`. |
| `POST /github/revoke`  | Revokes a GitHub App token when signing out. It only revokes those issued to it.                                                                                                                                                                                                                                                                                                           |
| `GET /health`          | Returns `{"ok":true}`.                                                                                                                                                                                                                                                                                                                                                                     |
| `GET /health/settings` | Says whether the saved settings can be read: `200` `{"settings":"ok"}`, `503` with the step that failed, or `501` without a store. It needs no token and reads the store once a minute at most.                                                                                                                                                                                            |

GitLab does not need this Worker to sign in: it uses PKCE, without a secret.

The same logic runs in two ways: as a Cloudflare Worker (this guide) or as a small Docker container, without a shell, with an unprivileged user and a health check (see the last section and the deployment guide: <https://github.com/didactika/git-wrapped/blob/main/docs/en/guides/developers/self-hosted-deployment.md>).

All answers are JSON. Errors have the form `{"error": "..."}`. The service only answers the origins in `ALLOWED_ORIGINS`, limits POST requests per address (`RATE_LIMIT_PER_MINUTE`, 30 by default; `429` with `Retry-After`), adds security headers, logs no tokens and uses no storage. The site uses PKCE with GitHub and `POST /github/token` forwards the `code_verifier`.

## What you need

- Docker. Nothing else is installed on the machine: Node and Wrangler run inside a container.
- A free Cloudflare account.
- Permission to create a GitHub App in the organization and, with GitLab, an OAuth application on the instance.

The commands of this guide run at the root of a clone of the repository (the service shares the checks of `packages/core`), with its libraries installed once:

```sh
docker run --rm -v "$PWD:/w" -w /w node:22-bookworm npm ci --ignore-scripts
```

In PowerShell, `${PWD}` is the current folder; in Bash, use `"$PWD"`. `wrangler.toml` is in `auth/worker`.

## 1. Create the GitHub App

A single GitHub App serves both to sign in and to let the synchronisation read the organization without personal tokens. The steps, the minimum permissions (read-only Contents, Pull requests and Issues) and the rotation are in the credentials guide: <https://github.com/didactika/git-wrapped/blob/main/docs/en/guides/developers/credentials.md>.

This service needs two values of the App:

- The **Client ID** (public variable `GITHUB_CLIENT_ID`).
- A **client secret** (secret `GITHUB_CLIENT_SECRET`, stored in step 6).

The **Callback URL** of the App must be the address of the site with a trailing slash, for example `https://wrapped.example.org/`.

## 2. Create the GitLab application (optional)

Repeat these steps on each GitLab instance.

1. Open GitLab, **Preferences**, **Applications**, **Add new application** (you can also create it in a group or, as an administrator, for the whole instance).
2. **Name**: for example `Wrapped`.
3. **Redirect URI**: the address of the site, `https://wrapped.example.org/`.
4. Clear **Confidential**. The application uses PKCE and has no secret.
5. In **Scopes**, select only `read_user`.
6. Select **Save application** and copy the **Application ID**. The secret is not needed.

## 3. Create the Cloudflare token

1. Sign in to <https://dash.cloudflare.com>.
2. Open **My Profile**, **API Tokens**, **Create Token**.
3. In the **Edit Cloudflare Workers** template, select **Use template**.
4. In **Account Resources** choose your account and in **Zone Resources** choose **All zones** (or the zone of your domain, if you are going to use one).
5. Select **Continue to summary**, **Create Token** and copy the token: it is not shown again.
6. The first time, open **Workers & Pages** in the dashboard and choose a `workers.dev` subdomain name if Cloudflare asks for one.

Keep the token in your password manager. Do not write it in any file of the repository.

## 4. Adjust `wrangler.toml`

Edit the `[vars]` section:

| Variable           | Value                                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ALLOWED_ORIGINS`  | Address of the site without a trailing slash. Several, separated by commas (for example the site and the test one).                                                                                    |
| `GITHUB_CLIENT_ID` | The Client ID of step 1.                                                                                                                                                                               |
| `GITLAB_HOSTS`     | Allowed GitLab instances, separated by commas, as `host=client_id`, for example `gitlab.example.com=abc123`. Only needed on encrypted instances. Without the client identifier no keys are handed out. |

## 5. Deploy

With PowerShell:

```powershell
$env:CLOUDFLARE_API_TOKEN = '<token of step 3>'
docker run --rm -it -v "${PWD}:/w" -w /w/auth/worker -e CLOUDFLARE_API_TOKEN node:22-bookworm npx wrangler deploy
```

With Bash:

```sh
export CLOUDFLARE_API_TOKEN='<token of step 3>'
docker run --rm -it -v "$PWD:/w" -w /w/auth/worker -e CLOUDFLARE_API_TOKEN node:22-bookworm npx wrangler deploy
```

If your token gives access to several Cloudflare accounts, add `-e CLOUDFLARE_ACCOUNT_ID=<account id>`.

The output shows the address of the Worker, for example `https://wrapped-auth.example.workers.dev`. It is the value of `proxy` and of `key_proxy` in the configuration.

## 6. Store the secrets

The GitHub secret (asked on the keyboard, it does not stay in the history of the terminal):

```powershell
docker run --rm -it -v "${PWD}:/w" -w /w/auth/worker -e CLOUDFLARE_API_TOKEN node:22-bookworm npx wrangler secret put GITHUB_CLIENT_SECRET
```

On encrypted instances only: the accounts with their keys. `git-wrapped build` writes `worker-secrets.json` next to the `--keys-out` file (for example `.wrapped/worker-secrets.json`): the accounts split into secrets of at most 4,500 bytes, `ACCOUNTS_1` … `ACCOUNTS_<n>`, and their number in `ACCOUNTS_PARTS` (a Cloudflare secret holds 5 KB). Mount its folder in the container and upload them all at once:

```powershell
docker run --rm -v "${PWD}:/w" -v "<keys-out folder>:/keys:ro" -w /w/auth/worker -e CLOUDFLARE_API_TOKEN node:22-bookworm npx wrangler secret bulk /keys/worker-secrets.json
```

Repeat this last command every time the site is generated again with a different master key or with new people. With a fixed `WRAPPED_MASTER_KEY`, the keys do not change. Never publish `worker-secrets.json`, `worker-accounts.json` or `keys.json`.

## 7. Configure the instance

In `config/wrapped.yml`:

```yaml
auth:
  providers:
    - { type: github, client_id: Iv23xxxx, proxy: https://wrapped-auth.example.workers.dev }
    - { type: gitlab, host: gitlab.example.com, client_id: abc }
  key_proxy: https://wrapped-auth.example.workers.dev # encrypted instances only
admins: [github-login, gitlab-login]
```

Everything in this block is public. The secrets only exist in Cloudflare.

## 8. Check that it works

Replace the addresses with yours.

```sh
# Status
curl https://wrapped-auth.example.workers.dev/health
# {"ok":true}

# An origin that is not allowed is rejected
curl -i -X POST https://wrapped-auth.example.workers.dev/key -H "Origin: https://other.example" -H "Content-Type: application/json" -d "{\"provider\":\"github\"}"
# HTTP/2 403   {"error":"origin_not_allowed"}

# Preflight request of an allowed origin
curl -i -X OPTIONS https://wrapped-auth.example.workers.dev/key -H "Origin: https://wrapped.example.org"
# HTTP/2 204   access-control-allow-origin: https://wrapped.example.org

# Key of a person. Your GitHub App must have issued the token (the one the site gets on sign-in, `ghu_...`); a personal token or one of another application gets 401 invalid_token
curl -i -X POST https://wrapped-auth.example.workers.dev/key -H "Origin: https://wrapped.example.org" -H "Authorization: Bearer <token>" -H "Content-Type: application/json" -d "{\"provider\":\"github\"}"
# 200 {"file":"...","key":"...","admin":false}   |   404 {"error":"not_found"} if the account is not in ACCOUNTS   |   401 {"error":"invalid_token"} if the token is not of the App
```

Error codes: `400` invalid request or instance not allowed; `429` too many requests; `401` the token is missing or the provider rejects it; `403` origin not allowed; `404` the account has no Wrapped; `501` a secret is missing; `502` the provider does not answer.

## What the Worker checks

- It only serves the origins in `ALLOWED_ORIGINS`, and the GitHub `redirect_uri` must belong to one of them.
- In `/key`, the token is verified with the provider's API (`https://api.github.com/user` or `https://<instance>/api/v4/user`) and only the instances in `GITLAB_HOSTS` are accepted. On GitLab, `https://<instance>/oauth/token/info` must also say that the token was issued to the configured application; a personal token is rejected. The answer holds only the entry of that account.
- The token identifies its owner and only gives access to the key of that person. It must have been issued to the configured application.
- On GitHub, GitLab, Gitea, Forgejo and Codeberg, the numeric identifier (`id`) of the account must match as well as the username: a name that has passed to another person hands out nothing.
- No tokens are stored or written to logs.

## Run it as a container

The same service runs anywhere with Docker:

```sh
docker build -f auth/worker/Dockerfile -t git-wrapped-auth .
docker run -d --name wrapped-auth -p 8080:8080 --read-only --cap-drop ALL --security-opt no-new-privileges \
  -e ALLOWED_ORIGINS=https://wrapped.example.org -e GITHUB_CLIENT_ID=Iv23xxxx \
  -e GITHUB_CLIENT_SECRET_FILE=/run/secrets/gh -e ACCOUNTS_FILE=/run/secrets/accounts \
  -v /path/to/secrets/gh:/run/secrets/gh:ro -v /path/to/secrets/accounts.json:/run/secrets/accounts:ro git-wrapped-auth
```

The variables are those of `wrangler.toml` plus `GITHUB_CLIENT_SECRET` and `ACCOUNTS`, the content of `worker-accounts.json`, or `ACCOUNTS_PARTS` with its parts (or their `_FILE` variants), `TRUSTED_PROXIES` (how many proxies in front add their address to `X-Forwarded-For`), `PORT` and `HOST`. Put a TLS proxy in front. For Docker Compose, Kubernetes and Helm, see the deployment guide.

## Development

The tests use a mocked `fetch` and run with the rest of the repository:

```sh
docker run --rm -v "$PWD:/w" -v gw-node-modules:/w/node_modules -w /w node:22-bookworm sh scripts/ci/ci.sh
```
