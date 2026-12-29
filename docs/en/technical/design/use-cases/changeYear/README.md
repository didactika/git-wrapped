---
id: UC-018
name: changeYear
title: Move to the new year
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-018 Move to the new year — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/changeYear/README.md) | [Analysis](../../../analysis/use-cases/changeYear/README.md) | **Design** | [Implementation](../../../implementation/use-cases/changeYear/README.md) | [Tests](../../../implementation/use-cases/changeYear/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/changeYear/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| resolvePeriod | core | `packages/core/src/period.ts:31` |
| periodsFor | service | `packages/cli/src/pipeline.ts:174` |
| offeredBundles | core | `packages/core/src/bundle.ts:86` |
| buildLive | service | `packages/web/src/live.ts:9` |

## Sequence

![Move to the new year](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| resolvePeriod | Period of the configuration, date, time zone | Start, end, label | — |
| offeredBundles | Wrapped of each period | Those with activity and the current one | — |

## Data touched

| Data | Operation |
| --- | --- |
| Files of the people | Written with every period |
