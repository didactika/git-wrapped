---
id: UC-021
name: announceYear
title: Announce an opened year
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-021 Announce an opened year: analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/announceYear/README.md) | **Analysis** | [Design](../../../design/use-cases/announceYear/README.md) | [Implementation](../../../implementation/use-cases/announceYear/README.md) | [Tests](../../../implementation/use-cases/announceYear/README.md#tests) |

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| NotifyCommand | boundary | The `notify` command and its log. |
| Announcer | control | Creates the issues and posts each notice once. |
| IssueBoard | boundary | The issues of a platform, seen with a verified identity. |
| Configuration | entity | Holds the channels, the switch and the years left out. |

## Collaboration

![Collaboration](./collaboration.svg)
