---
id: UC-022
name: saveSettings
title: Save the settings
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-022 Save the settings: design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/saveSettings/README.md) | [Analysis](../../../analysis/use-cases/saveSettings/README.md) | **Design** | [Implementation](../../../implementation/use-cases/saveSettings/README.md) | [Tests](../../../implementation/use-cases/saveSettings/README.md#tests) |

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| useSaving | hook | `packages/web/src/views/admin/saving.ts:43` |
| History | view | `packages/web/src/views/admin/History.tsx:11` |
| adminRoute | service | `auth/worker/src/admin.ts:78` |
| applySettingsOps | core | `packages/core/src/settings.ts:169` |
| configuredStore | factory | `auth/worker/src/stores.ts:12` |
| githubStore | store in a repository | `auth/worker/src/store.ts:54` |
| revisionStore | store of numbered revisions | `auth/worker/src/revisions.ts:29` |
| localLog | revisions in a folder | `auth/worker/src/store-local.ts:42` |
| settingsDatabase | revisions in a database | `packages/analytics/src/settings-db.ts:28` |
| pullStore | command `settings pull` | `packages/cli/src/settings-store.ts:108` |

## Sequence

![Save the settings](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| `POST /admin/settings` | `version`, `ops`, `confirm` | `version` | `not_admin`, `conflict`, `confirm_required`, `recent_sign_in_required`, `last_admin` |
| `POST /admin/restore` | `id`, `version`, `confirm` | `version` | The above and `unknown_revision` |

## Data touched

| Data | Operation |
| --- | --- |
| `settings.yml`, `rules.yml` of the store (files of a repository or folder, rows of `wrapped_settings` in a database) | Read and write |
