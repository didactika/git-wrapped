---
id: UC-009
name: syncSite
title: Sync the site
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-009 Sync the site — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/syncSite/README.md) | [Analysis](../../../analysis/use-cases/syncSite/README.md) | [Design](../../../design/use-cases/syncSite/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/syncSite/README.md#tests) |

Design: [README](../../../design/use-cases/syncSite/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| SyncPage | view | `packages/web/src/views/admin/SyncPage.tsx:19` |
| dispatchWorkflow | service | `packages/web/src/sync.ts:23` |
| validRepository | service | `packages/web/src/sync.ts:6` |
| repoInfo | build | `packages/cli/src/repoinfo.ts:2` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| asks for the default branch and runs the workflow on it | Step 2 | `packages/web/test/sync.test.ts:18` |
| sends the token only in the Authorization header and never in the address or the body | Step 2 | `packages/web/test/sync.test.ts:26` |
| translates GitHub errors into reasons the web explains | A5 | `packages/web/test/sync.test.ts:36` |
| warns if there is no network and rejects a repository that is not owner/name | A3, A5 | `packages/web/test/sync.test.ts:50` |
| writes the repository and the workflow in config.json for the “Sync now” button | Precondition | `packages/cli/test/pipeline.test.ts:200` |
