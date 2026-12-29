---
id: UC-009
name: syncSite
title: Sync the site
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-009 Sync the site — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/syncSite/README.md) | [Analysis](../../../analysis/use-cases/syncSite/README.md) | **Design** | [Implementation](../../../implementation/use-cases/syncSite/README.md) | [Tests](../../../implementation/use-cases/syncSite/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/syncSite/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| SyncPage | view | `packages/web/src/views/admin/SyncPage.tsx:19` |
| dispatchWorkflow | service | `packages/web/src/sync.ts:23` |
| repoInfo | build | `packages/cli/src/repoinfo.ts:2` |

## Sequence

![Sync the site](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| dispatchWorkflow | repository `owner/name`, workflow file, token | `{ ok, ref }` or `{ ok: false, reason }` | unauthorized, forbidden, notfound, invalid, network, other |

## Data touched

| Data | Operation |
| --- | --- |
| Workflow run (in GitHub) | Create |
