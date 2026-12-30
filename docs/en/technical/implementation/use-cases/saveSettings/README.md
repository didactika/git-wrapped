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
| Refuses an account that is not an administrator | A1 | `auth/worker/test/admin.test.ts:91` |
| One commit over the same version | Step 4 | `auth/worker/test/admin.test.ts:139` |
| A change made elsewhere is a conflict | A4 | `auth/worker/test/admin.test.ts:148` |
| Confirmation and recent sign-in | A2 | `auth/worker/test/admin.test.ts:193` |
| A save cut half way keeps the earlier settings | Step 4 | `auth/worker/test/stores.test.ts:64` |
| Two configured stores stop the start | Preconditions | `auth/worker/test/stores.test.ts:92` |
| A save through a store of its own, and the replaced version | Step 4, A4 | `auth/worker/test/stores.test.ts:108` |
| First settings and newest revision into a folder | `settings pull` | `auth/worker/test/stores.test.ts:151` |
