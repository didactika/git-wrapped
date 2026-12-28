---
id: UC-003
name: viewJourney
title: View my journey
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-003 View my journey — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/viewJourney/README.md) | **Analysis** | [Design](../../../design/use-cases/viewJourney/README.md) | [Implementation](../../../implementation/use-cases/viewJourney/README.md) | [Tests](../../../implementation/use-cases/viewJourney/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/viewJourney/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| JourneyScreen | boundary | Timeline, tabs, charts, panel and comparison. |
| JourneyAnalyzer | control | Summarises each period and builds the series and the comparison. |
| Wrapped | entity | The periods of the person. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

All the figures come from the Wrapped already loaded; the journey reads no other file.
