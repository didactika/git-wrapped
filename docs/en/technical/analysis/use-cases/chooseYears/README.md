---
id: UC-019
name: chooseYears
title: Choose the published years
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-019 Choose the published years — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/chooseYears/README.md) | **Analysis** | [Design](../../../design/use-cases/chooseYears/README.md) | [Implementation](../../../implementation/use-cases/chooseYears/README.md) | [Tests](../../../implementation/use-cases/chooseYears/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/chooseYears/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| YearsScreen | boundary | Shows the rule and the years, and takes the choice. |
| YearsRules | control | Says the state of each year and writes the rule. |
| Configuration | entity | The `years` key of the instance. |
| SiteFigures | entity | People with activity and archive state of each year. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The browser and the build apply the same rule to decide whether a year is published.
