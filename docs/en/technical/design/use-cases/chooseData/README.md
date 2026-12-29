---
id: UC-006
name: chooseData
title: Choose the data and design badges
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Choose the data and design badges — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/chooseData/README.md) | [Analysis](../../../analysis/use-cases/chooseData/README.md) | **Design** | [Implementation](../../../implementation/use-cases/chooseData/README.md) | [Tests](../../../implementation/use-cases/chooseData/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/chooseData/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| DataPage | view | `packages/web/src/views/admin/DataPage.tsx:30` |
| Studio | view | `packages/web/src/views/admin/Studio.tsx:23` |
| SourceEditor | view | `packages/web/src/views/admin/SourceEditor.tsx:15` |
| sourceErrors, cleanSource | service | `packages/web/src/admin/sources.ts:42` |
| PLATFORMS | catalogue | `packages/core/src/platforms.ts:245` |
| ConfigSchema | schema | `packages/core/src/config.ts:154` |
| evalCond, autoRarity | core | `packages/core/src/rules.ts:93` |
| METRICS | core | `packages/core/src/rules.ts:22` |

## Sequence

![Choose the data and design badges](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| ConfigSchema.safeParse | The patch with a title | Success, or the issue with the name of the field | Invalid options |
| evalCond | Condition, statistics of a person | true, false or null (no data) | — |

## Data touched

| Data | Operation |
| --- | --- |
| `data/index.json` and the files of up to 40 people | Read (preview of the badge) |
