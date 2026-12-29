---
id: UC-020
name: keepClosedYears
title: Keep the closed years
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-020 Keep the closed years — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/keepClosedYears/README.md) | **Analysis** | [Design](../../../design/use-cases/keepClosedYears/README.md) | [Implementation](../../../implementation/use-cases/keepClosedYears/README.md) | [Tests](../../../implementation/use-cases/keepClosedYears/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/keepClosedYears/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| Build | boundary | Takes the options of the run and reports what happened. |
| ArchiveStore | boundary | Brings, checks and writes the files of the archive. |
| ArchiveReconciler | control | Decides, for each person and year, what is published and what is stored. |
| ArchivedYear | entity | What was computed about a person and a closed year, with its statistics version and inputs. |
| Configuration | entity | The `archive`, `people`, `exclude` and `encrypt` keys. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

Writing the branch is kept apart from computing: the part with write access runs none of the engine.
