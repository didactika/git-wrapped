---
id: CFG
status: reviewed
origin: code
sourceOfTruth: code
---

# Project configuration

| Item | Value |
| --- | --- |
| Language | TypeScript 5, Node.js 22.24 or later |
| Framework | Preact and Vite (site), zod (configuration), Cloudflare Worker or Node server (sign-in service) |
| Persistence | Static JSON files, optionally encrypted; no database |
| Testing | Vitest |
| Build and run | `docker run --rm -v "$PWD:/w" -w /w node:22-bookworm sh scripts/ci.sh` installs, type-checks, tests, builds and checks the generated site; `git-wrapped build` writes a site. |

## Environment variables

| Variable | Used by | Required | Description |
| --- | --- | --- | --- |
| `GITHUB_TOKEN`, `GITLAB_TOKEN` | build | One per source | Read-only tokens; the names can be changed with `token_env`. |
| `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY_FILE` / `GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_INSTALLATION_ID` | build | Instead of a token | GitHub App that reads the organization. |
| `<NAME>_FILE` | build | With any credential variable | File that holds the value; it takes precedence over `<NAME>`. |
| `GW_DEPLOYMENT` | build | Set by Compose, the manifests and the chart | Kind of deployment that the administration area describes. Detected when absent. |
| `WRAPPED_MASTER_KEY` | build | Encrypted instances | Master secret of at least 256 bits in base64url. |
| `GITHUB_REPOSITORY`, `GITHUB_WORKFLOW_REF`, `GW_WORKFLOW` | build | No | Repository and workflow that the Sync tab starts. |
| `SITE_DIR`, `CONFIG`, `CACHE`, `KEYS_OUT`, `SYNC_ONCE`, `SYNC_INTERVAL_SECONDS`, `SYNC_RETRY_SECONDS`, `KEEP_RELEASES`, `GITLAB_TOKEN_FILE`, `WRAPPED_MASTER_KEY_FILE` | synchronisation | No | Folders, schedule and secrets mounted as files. |
| `ALLOWED_ORIGINS`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITLAB_HOSTS`, `ACCOUNTS` (or `ACCOUNTS_PARTS` with `ACCOUNTS_<n>`), `RATE_LIMIT_PER_MINUTE`, `TRUSTED_PROXIES`, `PORT`, `HOST` | sign-in service | `ALLOWED_ORIGINS` | See the reference of the sign-in service. |
