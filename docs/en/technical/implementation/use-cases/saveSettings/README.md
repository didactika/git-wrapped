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
| githubStore | store | `auth/worker/src/store.ts:54` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| Refuses an account that is not an administrator | A1 | `auth/worker/test/admin.test.ts:91` |
| One commit over the same version | Step 4 | `auth/worker/test/admin.test.ts:139` |
| A change made elsewhere is a conflict | A4 | `auth/worker/test/admin.test.ts:148` |
| Confirmation and recent sign-in | A2 | `auth/worker/test/admin.test.ts:193` |
