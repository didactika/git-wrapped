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
| DataTab | view | `packages/web/src/views/admin/DataTab.tsx:24` |
| StudioTab | view | `packages/web/src/views/admin/StudioTab.tsx:17` |
| ConfigSchema | schema | `packages/core/src/config.ts:109` |
| evalCond, autoRarity | core | `packages/core/src/rules.ts:65` |
| METRICS | core | `packages/core/src/rules.ts:18` |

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
