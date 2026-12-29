---
id: UC-001
name: signIn
title: Sign in
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-001 Sign in — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/signIn/README.md) | [Analysis](../../../analysis/use-cases/signIn/README.md) | [Design](../../../design/use-cases/signIn/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/signIn/README.md#tests) |

Design: [README](../../../design/use-cases/signIn/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| App (routing and callback) | view | `packages/web/src/App.tsx:43` |
| Login | view | `packages/web/src/views/Login.tsx:21` |
| prepareSignIn | service | `packages/web/src/auth/oauth.ts:60` |
| completeSignIn | service | `packages/web/src/auth/oauth.ts:108` |
| parseCallback | service | `packages/web/src/auth/oauth.ts:50` |
| resolveRoles, isAdmin | service | `packages/web/src/auth/roles.ts:31` |
| session store | service | `packages/web/src/auth/session.ts:64` |
| githubToken | endpoint | `auth/worker/src/index.ts:115` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| keeps the state in sessionStorage and rejects a different state | A4 | `packages/web/test/auth.test.ts:44` |
| exchanges the code through the proxy and reads the profile (GitHub) | Main flow, GitHub | `packages/web/test/auth.test.ts:51` |
| uses PKCE without a secret for GitLab | Main flow, GitLab | `packages/web/test/auth.test.ts:63` |
| explains a refusal and a failed exchange | A3, A5 | `packages/web/test/auth.test.ts:74` |
| lives in the given store, expires and clears | A7, RN-012 | `packages/web/test/auth.test.ts:88` |
| gives person and admin together when both apply, and the demo exactly one | A2, RN-013 | `packages/web/test/auth.test.ts:107` |
| reads the routes of the app | A1, A2, A7 | `packages/web/test/route.test.ts:5` |
| intercambia el código y devuelve solo el token y el alcance | Service, main flow | `auth/worker/test/index.test.ts:72` |
