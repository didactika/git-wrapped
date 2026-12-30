---
id: UC-022
name: saveSettings
title: Save the settings
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-022 Save the settings: implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/saveSettings/README.md) | [Analysis](../../../analysis/use-cases/saveSettings/README.md) | [Design](../../../design/use-cases/saveSettings/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/saveSettings/README.md#tests) |

## Code

| Element | Kind | Location |
| --- | --- | --- |
| useSaving | hook | `packages/web/src/views/admin/saving.ts:43` |
| adminRoute | service | `auth/worker/src/admin.ts:78` |
| applySettingsOps | core | `packages/core/src/settings.ts:169` |
| configuredStore | factory | `auth/worker/src/stores.ts:12` |
| githubStore | store | `auth/worker/src/store.ts:54` |
| revisionStore | store | `auth/worker/src/revisions.ts:29` |
| localLog | store | `auth/worker/src/store-local.ts:42` |
| settingsDatabase | store | `packages/analytics/src/settings-db.ts:28` |
| pullStore | command | `packages/cli/src/settings-store.ts:108` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| refuses an account that is not an administrator, or not of the site, without reading the store | A1 | `auth/worker/test/admin.test.ts:91` |
| writes one commit over the same version, keeping what was written by hand | Step 4 | `auth/worker/test/admin.test.ts:139` |
| a change made elsewhere is a conflict and nothing is written over it | A4 | `auth/worker/test/admin.test.ts:148` |
| ask for a confirmation and a sign-in of the last ten minutes, checked here | A2 | `auth/worker/test/admin.test.ts:193` |
| stays on the earlier settings, whole, after a save cut half way, and finishes one that was only not linked | Step 4 | `auth/worker/test/stores.test.ts:64` |
| two stop the start, naming the variables and never the address | Preconditions | `auth/worker/test/stores.test.ts:92` |
| saves what the administration sends and refuses the version that was replaced | Step 4, A4 | `auth/worker/test/stores.test.ts:108` |
| writes the first settings from the configuration once and brings the newest into a folder | `settings pull` | `auth/worker/test/stores.test.ts:151` |
