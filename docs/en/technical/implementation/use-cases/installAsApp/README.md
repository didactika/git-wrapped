---
id: UC-014
name: installAsApp
title: Install as an app
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-014 Install as an app — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/installAsApp/README.md) | [Analysis](../../../analysis/use-cases/installAsApp/README.md) | [Design](../../../design/use-cases/installAsApp/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/installAsApp/README.md#tests) |

Design: [README](../../../design/use-cases/installAsApp/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| PwaLayer | view | `packages/web/src/pwa/Layer.tsx:14` |
| InstallEntry | view | `packages/web/src/pwa/Layer.tsx:82` |
| installMode | policy | `packages/web/src/pwa/install.ts:51` |
| shouldShowCard | policy | `packages/web/src/pwa/install.ts:104` |
| startPwa | service | `packages/web/src/pwa/state.ts:61` |
| registerWorker | service | `packages/web/src/pwa/register.ts:14` |
| precache, navigate, shell, config | worker | `packages/web/src/pwa/sw.ts:46` |
| strategyFor | rules | `packages/core/src/pwa.ts:60` |
| buildManifest | build | `packages/cli/src/pwa.ts:46` |
| finishPwa | build | `packages/cli/src/pwa.ts:198` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| the shell is served from the cache and the configuration goes to the network first | Step 4, RN-019 | `packages/core/test/pwa.test.ts:42` |
| does not touch personal or encrypted data | RN-019 | `packages/core/test/pwa.test.ts:54` |
| funciona bajo una ruta  | Step 4 | `packages/core/test/pwa.test.ts:68` |
| on the home page, after the first interaction and with no dismissals | Step 1, RN-042 | `packages/web/test/install.test.ts:74` |
| "Not now" hides it for some days and it comes back later | A1 | `packages/web/test/install.test.ts:77` |
| «No volver a mostrar» es definitivo | A2 | `packages/web/test/install.test.ts:84` |
| on iPhone and iPad the steps are shown, whatever the browser | A3 | `packages/web/test/install.test.ts:45` |
| Safari on Mac, Firefox on Android and Firefox on computers have their message | A3, A4 | `packages/web/test/install.test.ts:50` |
| already installed: nothing is offered, not even with the browser's prompt saved | A5 | `packages/web/test/install.test.ts:61` |
| an encrypted instance never stores the .enc files or the data | RN-019 | `packages/cli/test/pwa.test.ts:159` |
| is valid against the schema, also with a long title or symbols | Manifest | `packages/cli/test/pwa.test.ts:37` |
| End-to-end in Chromium (`scripts/pwa-e2e.mjs`): installable manifest, worker controls the page, shell offline, no personal data in Cache Storage, update flow, invitation flows, `/sub/` | Steps 1 to 4, A1 to A7 | `scripts/pwa-e2e.mjs:106` |
