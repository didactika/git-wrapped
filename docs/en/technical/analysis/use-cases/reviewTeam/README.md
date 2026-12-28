---
id: UC-005
name: reviewTeam
title: Review the team
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-005 Review the team — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/reviewTeam/README.md) | **Analysis** | [Design](../../../design/use-cases/reviewTeam/README.md) | [Implementation](../../../implementation/use-cases/reviewTeam/README.md) | [Tests](../../../implementation/use-cases/reviewTeam/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/reviewTeam/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| OverviewScreen | boundary | Filters, totals, chart, table and panel. |
| OverviewController | control | Applies the filters to the summary rows and totals them. |
| Person | entity | The rows of the summary. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The overview is read-only and lists people alphabetically on purpose.
