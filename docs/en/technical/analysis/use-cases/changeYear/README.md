---
id: UC-018
name: changeYear
title: Move to the new year
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-018 Move to the new year — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/changeYear/README.md) | **Analysis** | [Design](../../../design/use-cases/changeYear/README.md) | [Implementation](../../../implementation/use-cases/changeYear/README.md) | [Tests](../../../implementation/use-cases/changeYear/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/changeYear/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| Schedule | boundary | Starts the build. |
| PeriodResolver | control | Decides the current year and the periods of each person. |
| Period | entity | Start, end and label. |
| Wrapped | entity | One for each period. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

Nothing is stored about the change: each build computes it from the date.
