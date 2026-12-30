---
title: "Sign-in service"
summary: "The service that exchanges sign-in codes for tokens and delivers personal keys: endpoints, variables, headers and how to run it."
order: 40
---

The sign-in service is a single piece of code with two ways to run it: as a Cloudflare Worker (see the [`auth/worker`](https://github.com/didactika/git-wrapped/tree/main/auth/worker) folder of the repository) or as a small container (a Node server with a non-root user, a read-only file system and a health check). The site only needs its address, which you give as `proxy` of the providers that use it and as `key_proxy` (see [Sign-in configuration](page:reference/sign-in-configuration)). It stores nothing and does not log tokens.

## Endpoints

| Endpoint | What it does |
|---|---|
| `POST /github/token` | Exchanges the authorisation code of the GitHub App for an access token. It needs the client secret, which is why GitHub sign-in needs the service. The `redirect_uri` must belong to an allowed origin. The site sends a PKCE verifier, which is forwarded to GitHub. |
| `POST /github/revoke` | Revokes a token of the GitHub App when a session ends. It takes `{ "token": "…" }`; GitHub revokes only tokens issued to that App, and any other token is answered with `401`. |
| `POST /oauth/token` | Exchanges the code of Gitea, Forgejo and Codeberg (with the PKCE verifier, no secret) or of Bitbucket Cloud (with the consumer secret). Only the servers in `GITEA_HOSTS` are contacted. |
| `POST /key` | Delivers the personal file and key of an encrypted instance. The visitor sends the token of their sign-in in the `Authorization` header; the service asks the provider who owns it and looks the account up in `ACCOUNTS`. With GitHub, it accepts only tokens issued to the GitHub App whose Client ID and client secret it holds (`GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`) and rejects any other token, or an answer of GitHub that does not name that App, with `401`. With GitHub, GitLab, Gitea, Forgejo and Codeberg, the numeric identifier of the person must also be the `id` of the account in `ACCOUNTS`; otherwise the answer is 404. With Azure DevOps, the token must have been issued to `AZURE_CLIENT_ID` for Azure DevOps in a directory of `AZURE_TENANTS`, and the person is identified by the directory and object identifiers (`tid` and `oid`), never by the e-mail address or the sign-in name. With GitLab, the token must have been issued to the application whose client ID is written in `GITLAB_HOSTS`; personal access tokens are rejected. With Bitbucket Cloud, the person is identified by the `account_id`. With Gitea, Forgejo, Codeberg and Bitbucket Cloud, the token must have been exchanged by this service for the configured application, which the service proves with a signature it returns at the exchange. Answers `{ file, key, admin }`, `{ admin: true }` for an administrator without a Wrapped, or 404 when the account is neither. |
| `POST /admin/read`, `/admin/settings`, `/admin/history`, `/admin/restore` | Read, save, list and restore the [settings store](page:guides/developers/settings-store). Only for administrators who signed in with GitHub or GitLab and are listed in `ACCOUNTS` with their numeric identifier. A save names the version it was made on and is refused if another came in between. A change of administrators or of accounts also needs a confirmation and a sign-in of the last ten minutes. |
| `POST /settings/live` | Gives a signed-in account of the site the saved title, languages and pace of the story before the next publication. |
| `GET /health` | Answers `{"ok":true}`. The image uses it for its health check. |

## Variables

| Variable | Meaning |
|---|---|
| `ALLOWED_ORIGINS` | Addresses of the site, separated by commas. Required. Any other origin is refused. |
| `GITHUB_CLIENT_ID` | Client ID of the GitHub App. |
| `GITHUB_CLIENT_SECRET` or `GITHUB_CLIENT_SECRET_FILE` | Client secret of the GitHub App. |
| `GITLAB_HOSTS` | GitLab instances for which keys are delivered, separated by commas, as `host=client_id`. |
| `GITEA_HOSTS` | Gitea, Forgejo and Codeberg servers, separated by commas, as `host` or `host=client_id`. Keys are delivered only for servers written with their client ID. |
| `BITBUCKET_CLIENT_ID` and `BITBUCKET_CLIENT_SECRET` or `BITBUCKET_CLIENT_SECRET_FILE` | OAuth consumer of Bitbucket Cloud. |
| `AZURE_CLIENT_ID`, `AZURE_TENANTS` | Application of Microsoft Entra ID and the identifiers (GUID) of the allowed directories, separated by commas. Both are required to deliver keys. |
| `ACCOUNTS` or `ACCOUNTS_FILE` | Content of `worker-accounts.json` (encrypted instances). |
| `ACCOUNTS_PARTS` and `ACCOUNTS_1` … `ACCOUNTS_<n>` | The same map in parts, for a team that does not fit in one secret (a Cloudflare secret holds 5 KB); the content of `worker-secrets.json`. `ACCOUNTS_PARTS` is their number. When it is set, `ACCOUNTS` is ignored and so are parts beyond that number; if one of the parts is missing or is not valid, `/key` answers 501 to everyone. |
| `SETTINGS_REPOSITORY`, `SETTINGS_APP_ID`, `SETTINGS_APP_KEY` | The [settings store](page:guides/developers/settings-store): its repository and the App that writes to it. |
| `SETTINGS_DIR` | Container only: folder where the administration saves (see [Saving from the administration](page:guides/developers/self-hosted-deployment#saving-from-the-administration)). |
| `SETTINGS_DATABASE_URL` or `SETTINGS_DATABASE_URL_FILE` | Container only: database where the administration saves. Also `SETTINGS_DATABASE_USER`, `SETTINGS_DATABASE_PASSWORD` (or their `_FILE`) and `SETTINGS_DATABASE_PLAINTEXT_HOSTS`. |
| `RATE_LIMIT_PER_MINUTE` | POST requests per address and minute (30 by default, `0` disables). |
| `TRUSTED_PROXIES` | How many proxies in front of the service add their address to `X-Forwarded-For` (0 by default). |
| `PORT`, `HOST` | Listening port (8080) and address (`0.0.0.0`). |


`GITLAB_HOSTS` must list every GitLab instance for which keys are delivered, with the client ID of the application the site signs in with (`GITLAB_HOSTS=gitlab.example.com=your-client-id`). A host that is not listed is refused, and a host without a client ID delivers no keys.

GitHub, GitLab, Gitea, Forgejo and Codeberg accounts are identified by their user name and numeric identifier together (see [Encrypted instance](page:guides/developers/encrypted-instance)): whoever takes a released user name receives nothing. When a person changes their user name, update `login` in `people` and build the site again.

## Security measures

- **Origins**: only the addresses in `ALLOWED_ORIGINS` receive CORS headers; any other POST is refused with 403 before reaching a provider. The `redirect_uri` of the GitHub exchange must belong to one of them.
- **Sign-in flow**: the site generates a random `state` for each attempt and checks it when the provider returns. GitLab, Gitea, Forgejo, Codeberg and Azure DevOps also use PKCE; Bitbucket Cloud does not offer it, so its secret stays in the service. GitHub also uses PKCE, with the verifier forwarded by the service.
- **Rate limit**: 30 POST requests per minute and address by default; answered with `429` and `Retry-After`. Add the limit of your proxy or of Cloudflare as a second layer.
- **No token in logs**: tokens are not written to any log, response or error message, and nothing is stored.
- **Headers**: every response carries `Cache-Control: no-store`, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, a `Content-Security-Policy` that allows nothing, `X-Frame-Options: DENY` and `Strict-Transport-Security`. The site server adds `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` and `Permissions-Policy`.
- **Secrets**: only through the environment or mounted files, never in an image, a chart value or a ConfigMap.
- **Containers**: non-root, read-only root file system, all capabilities dropped, no privilege escalation, no service account token, resource limits and probes.
