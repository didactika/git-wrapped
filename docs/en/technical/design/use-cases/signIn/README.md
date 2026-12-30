---
id: UC-001
name: signIn
title: Sign in
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-001 Sign in — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/signIn/README.md) | [Analysis](../../../analysis/use-cases/signIn/README.md) | **Design** | [Implementation](../../../implementation/use-cases/signIn/README.md) | [Tests](../../../implementation/use-cases/signIn/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/signIn/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| App | view | `packages/web/src/App.tsx:43` |
| Login | view | `packages/web/src/views/Login.tsx:21` |
| prepareSignIn | service | `packages/web/src/auth/oauth.ts:60` |
| completeSignIn | service | `packages/web/src/auth/oauth.ts:108` |
| resolveRoles | service | `packages/web/src/auth/roles.ts:31` |
| saveSession, loadSession | service | `packages/web/src/auth/session.ts:64` |
| visibleProviders | service | `packages/web/src/auth/providers.ts:27` |
| releaseToken, revokeToken | service | `packages/web/src/auth/tokens.ts:13` |
| githubRevoke (`POST /github/revoke`) | endpoint | `auth/worker/src/index.ts:183` |
| githubToken (`POST /github/token`) | endpoint | `auth/worker/src/index.ts:118` |

## Sequence

![Sign-in with GitHub](./sequence.svg)

![Sign-in with GitLab](./sequence-gitlab.svg)

![Sign-in with Gitea, Forgejo, Codeberg, Bitbucket Cloud or Azure DevOps](./sequence-platforms.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| prepareSignIn | Providers, target, scope, return address | Address of the provider | Provider not configured |
| completeSignIn | code, state | Session, or a failure: denied, state, exchange, profile, network, config | The failures listed |
| `POST /github/token` | `code`, `redirect_uri`, `code_verifier` | `access_token`, `scope` | 400, 403, 429, 501, 502 |
| `POST /github/revoke` | `token` | `{ revoked }` | 400, 401, 403, 429, 501, 502 |

## Data touched

| Data | Operation |
| --- | --- |
| Session (session storage of the tab) | Create, read, clear |
| Personal key (IndexedDB, non-extractable) | Create, read, clear |
| Sign-in in progress (state, verifier) | Create, read once, clear |
| `data/config.json` | Read |
