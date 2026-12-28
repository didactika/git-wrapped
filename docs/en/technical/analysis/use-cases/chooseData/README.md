---
id: UC-006
name: chooseData
title: Choose the data and design badges
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Choose the data and design badges — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/chooseData/README.md) | **Analysis** | [Design](../../../design/use-cases/chooseData/README.md) | [Implementation](../../../implementation/use-cases/chooseData/README.md) | [Tests](../../../implementation/use-cases/chooseData/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/chooseData/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| DataScreen | boundary | Fields, validation messages and preview. |
| ConfigurationController | control | Validates the fields, builds the patch and evaluates the badge on the people. |
| Configuration | entity | The options being edited. |
| Badge | entity | The rule being designed. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The schema is the one of the build, so what the page accepts the build accepts.
