---
id: UC-003
name: viewJourney
title: View my journey
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-003 View my journey — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/viewJourney/README.md) | [Analysis](../../../analysis/use-cases/viewJourney/README.md) | **Design** | [Implementation](../../../implementation/use-cases/viewJourney/README.md) | [Tests](../../../implementation/use-cases/viewJourney/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/viewJourney/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| Journey | view | `packages/web/src/views/Journey.tsx:12` |
| Explorer | view | `packages/web/src/journey/Explorer.tsx:21` |
| Timeline | view | `packages/web/src/views/home/Timeline.tsx:10` |
| CompareYears | view | `packages/web/src/journey/Compare.tsx:17` |
| CatChart | chart | `packages/web/src/journey/CatChart.tsx:33` |
| summarize | service | `packages/web/src/stats/aggregate.ts:37` |
| compare | service | `packages/web/src/stats/aggregate.ts:95` |

## Sequence

![View my journey](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| summarize | PersonFile | One YearSummary per period | — |
| compare | Two YearSummary | Rows with both values and the change | — |

## Data touched

| Data | Operation |
| --- | --- |
| PersonFile of the session (memory) | Read |
