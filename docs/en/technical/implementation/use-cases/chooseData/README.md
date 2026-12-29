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
| DataPage | view | `packages/web/src/views/admin/DataPage.tsx:33` |
| ConfigSchema | schema | `packages/core/src/config.ts:154` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| lee YAML y aplica valores por defecto | Step 1 | `packages/core/test/core.test.ts:175` |
| rechaza una configuración inválida | A1 | `packages/core/test/core.test.ts:181` |
