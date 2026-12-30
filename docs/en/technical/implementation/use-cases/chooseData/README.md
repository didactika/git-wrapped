---
id: UC-006
name: chooseData
title: Choose the data
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Choose the data — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/chooseData/README.md) | [Analysis](../../../analysis/use-cases/chooseData/README.md) | [Design](../../../design/use-cases/chooseData/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/chooseData/README.md#tests) |

Design: [README](../../../design/use-cases/chooseData/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| DataPage | view | `packages/web/src/views/admin/DataPage.tsx:30` |
| SourceEditor | view | `packages/web/src/views/admin/SourceEditor.tsx:15` |
| sourceErrors | service | `packages/web/src/admin/sources.ts:42` |
| PLATFORMS | catalogue | `packages/core/src/platforms.ts:245` |
| ConfigSchema | schema | `packages/core/src/config.ts:161` |
| CredentialsCard | view | `packages/web/src/views/admin/Credentials.tsx:62` |
| steps | service | `packages/web/src/admin/credentials.ts` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| reads YAML and applies default values | Step 1 | `packages/core/test/core.test.ts:175` |
| sources of every platform | Step 1 | `packages/web/test/adminplatforms.test.ts:86` |
| rejects an invalid configuration | A1 | `packages/core/test/core.test.ts:181` |
| GitHub Actions: the secret, the link to the repository secrets and the line of the workflow | Step 3, RF-019 | `packages/web/test/credentials.test.ts:12` |
