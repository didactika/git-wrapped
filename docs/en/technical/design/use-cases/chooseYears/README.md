---
id: UC-019
name: chooseYears
title: Choose the published years
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-019 Choose the published years — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/chooseYears/README.md) | [Analysis](../../../analysis/use-cases/chooseYears/README.md) | **Design** | [Implementation](../../../implementation/use-cases/chooseYears/README.md) | [Tests](../../../implementation/use-cases/chooseYears/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/chooseYears/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| YearsPage | view | `packages/web/src/views/admin/YearsPage.tsx:16` |
| years rules | service | `packages/web/src/admin/years.ts:22` |
| yearAvailable | rule shared with the build | `packages/core/src/years.ts:29` |

## Sequence

![Choose the published years](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| stateOf | rule, year, context | published, scheduled, closed or hidden | none |
| setYear | rule, year, on | new rule | none |
| yearsValue | new rule, value in the file | value to write | none |

## Data touched

| Data | Operation |
| --- | --- |
| `years` in the configuration | Update (pending change) |
