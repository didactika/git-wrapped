---
title: "Sign-in service"
summary: "The service that exchanges sign-in codes for tokens and delivers personal keys: endpoints, variables, headers and how to run it."
order: 40
---

The sign-in service is a single piece of code with two ways to run it: as a Cloudflare Worker (see the [`auth/worker`](https://github.com/didactika/git-wrapped/tree/main/auth/worker) folder of the repository) or as a small container (a Node server with a non-root user, a read-only file system and a health check). The site only needs its address, which you give as `proxy` of the providers that use it and as `key_proxy` (see [Sign-in configuration](page:reference/sign-in-configuration)). It stores nothing and does not log tokens.

## Endpoints

| Endpoint | What it does |
|---|---|
| `POST /github/token` | Exchanges the authorisation code of the GitHub App for an access token. It needs the client secret, which is why GitHub sign-in needs the service. The `redirect_uri` must belong to an allowed origin. A PKCE verifier is forwarded to GitHub when the site sends one. |
| `POST /oauth/token` | Exchanges the code of Gitea, Forgejo and Codeberg (with the PKCE verifier, no secret) or of Bitbucket Cloud (with the consumer secret). Only the servers in `GITEA_HOSTS` are contacted. |
| `POST /key` | Delivers the personal file and key of an encrypted instance. The visitor sends the token of their sign-in in the `Authorization` header; the service asks the provider who owns it and looks the account up in `ACCOUNTS`. With GitHub, it accepts only tokens issued to the GitHub App whose Client ID and client secret it holds (`GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`) and rejects any other token with `401`. With Azure DevOps, the token must have been issued to `AZURE_CLIENT_ID` for Azure DevOps in a directory of `AZURE_TENANTS`, and the person is identified by the directory and object identifiers (`tid` and `oid`), never by the e-mail address or the sign-in name. With GitLab, the token must have been issued to the application whose client ID is written in `GITLAB_HOSTS`; personal access tokens are rejected. With Bitbucket Cloud, the person is identified by the `account_id`. With Gitea, Forgejo, Codeberg and Bitbucket Cloud, the token must have been exchanged by this service for the configured application, which the service proves with a signature it returns at the exchange. Answers `{ file, key, admin }`, `{ admin: true }` for an administrator without a Wrapped, or 404 when the account is neither. |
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
| `RATE_LIMIT_PER_MINUTE` | POST requests per address and minute (30 by default, `0` disables). |
| `TRUSTED_PROXIES` | How many proxies in front of the service add their address to `X-Forwarded-For` (0 by default). |
| `PORT`, `HOST` | Listening port (8080) and address (`0.0.0.0`). |


`GITLAB_HOSTS` must list every GitLab instance for which keys are delivered, with the client ID of the application the site signs in with (`GITLAB_HOSTS=gitlab.example.com=your-client-id`). A host that is not listed is refused, and a host without a client ID delivers no keys.

GitHub, GitLab, Gitea, Forgejo and Codeberg accounts are identified by their user name. When a person changes their user name or leaves, update or remove the account in `people` and build the site again, so that whoever takes the released name later receives nothing.

## Security measures

- **Origins**: only the addresses in `ALLOWED_ORIGINS` receive CORS headers; any other POST is refused with 403 before reaching a provider. The `redirect_uri` of the GitHub exchange must belong to one of them.
- **Sign-in flow**: the site generates a random `state` for each attempt and checks it when the provider returns. GitLab, Gitea, Forgejo, Codeberg and Azure DevOps also use PKCE; Bitbucket Cloud does not offer it, so its secret stays in the service. The service forwards a PKCE verifier to GitHub when the site sends one.
- **Rate limit**: 30 POST requests per minute and address by default; answered with `429` and `Retry-After`. Add the limit of your proxy or of Cloudflare as a second layer.
- **No token in logs**: tokens are not written to any log, response or error message, and nothing is stored.
- **Headers**: every response carries `Cache-Control: no-store`, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, a `Content-Security-Policy` that allows nothing, `X-Frame-Options: DENY` and `Strict-Transport-Security`. The site server adds `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` and `Permissions-Policy`.
- **Secrets**: only through the environment or mounted files, never in an image, a chart value or a ConfigMap.
- **Containers**: non-root, read-only root file system, all capabilities dropped, no privilege escalation, no service account token, resource limits and probes.
