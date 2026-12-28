---
id: UC-004
name: updateMyData
title: Update my data
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-004 Update my data — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/updateMyData/README.md) | **Analysis** | [Design](../../../design/use-cases/updateMyData/README.md) | [Implementation](../../../implementation/use-cases/updateMyData/README.md) | [Tests](../../../implementation/use-cases/updateMyData/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/updateMyData/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| UpdateCard | boundary | Offers the update, the private option and the organizations and shows the progress and the result. |
| LiveUpdater | control | Reads GitHub and computes a Wrapped for each year. |
| Session | entity | Holds the GitHub token and its permissions. |
| Wrapped | entity | The result that replaces the loaded one. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The computation is the same as the one of the build, so the figures agree; only the source of the events differs.
