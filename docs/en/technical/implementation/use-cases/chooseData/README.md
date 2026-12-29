---
id: UC-006
name: chooseData
title: Choose the data and design badges
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Choose the data and design badges — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/chooseData/README.md) | [Analysis](../../../analysis/use-cases/chooseData/README.md) | [Design](../../../design/use-cases/chooseData/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/chooseData/README.md#tests) |

Design: [README](../../../design/use-cases/chooseData/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| DataPage | view | `packages/web/src/views/admin/DataPage.tsx:30` |
| Studio | view | `packages/web/src/views/admin/Studio.tsx:23` |
| SourceEditor | view | `packages/web/src/views/admin/SourceEditor.tsx:15` |
| sourceErrors | service | `packages/web/src/admin/sources.ts:42` |
| PLATFORMS | catalogue | `packages/core/src/platforms.ts:245` |
| ConfigSchema | schema | `packages/core/src/config.ts:154` |
| autoRarity | core | `packages/core/src/rules.ts:199` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| lee YAML y aplica valores por defecto | Step 1 | `packages/core/test/core.test.ts:171` |
| what the source form of each platform writes is accepted by the core | Step 1 | `packages/web/test/adminplatforms.test.ts:86` |
| rechaza una configuración inválida | A1 | `packages/core/test/core.test.ts:177` |
| las condiciones desconocidas se ignoran | RN-004 | `packages/core/test/core.test.ts:76` |
| rareza automática | Step 2 | `packages/core/test/core.test.ts:81` |
