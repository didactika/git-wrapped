---
id: UC-010
name: collectAndBuildSite
title: Collect the data and build the site
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-010 Collect the data and build the site — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/collectAndBuildSite/README.md) | **Analysis** | [Design](../../../design/use-cases/collectAndBuildSite/README.md) | [Implementation](../../../implementation/use-cases/collectAndBuildSite/README.md) | [Tests](../../../implementation/use-cases/collectAndBuildSite/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/collectAndBuildSite/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| BuildCommand | boundary | The command line, the Action and the synchronisation script. |
| PublicationController | control | Collects, joins, computes, writes and checks. |
| Configuration | entity | What to read and how. |
| Person | entity | The people formed from the accounts. |
| Wrapped | entity | What is computed for each person and period. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

Collecting and computing are separate so a cached collection can be reused (`--from-cache`).
