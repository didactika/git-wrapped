---
id: UC-003
name: viewJourney
title: View my journey
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-003 View my journey — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/viewJourney/README.md) | [Analysis](../../../analysis/use-cases/viewJourney/README.md) | [Design](../../../design/use-cases/viewJourney/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/viewJourney/README.md#tests) |

Design: [README](../../../design/use-cases/viewJourney/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| Journey | view | `packages/web/src/views/Journey.tsx:14` |
| Explorer | view | `packages/web/src/journey/Explorer.tsx:23` |
| Timeline | view | `packages/web/src/views/home/Timeline.tsx:11` |
| CompareYears | view | `packages/web/src/journey/Compare.tsx:19` |
| CatChart | chart | `packages/web/src/journey/CatChart.tsx:33` |
| summarize | service | `packages/web/src/stats/aggregate.ts:39` |
| compare | service | `packages/web/src/stats/aggregate.ts:97` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| starts the explorer with the latest ones and says which are chosen | Step 2 | `packages/web/test/years.test.ts:72` |
| measures change, with no percentage from zero | Step 4 | `packages/web/test/stats.test.ts:14` |
| joins the months of the chosen years in time order | Step 2 | `packages/web/test/stats.test.ts:15` |
| groups the less used languages and keeps every row at 100 | Step 2 | `packages/web/test/stats.test.ts:20` |
| filters by repository | Step 2 | `packages/web/test/stats.test.ts:25` |
| compares two years side by side | Step 4 | `packages/web/test/stats.test.ts:29` |
