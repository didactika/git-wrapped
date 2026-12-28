---
id: UC-009
name: syncSite
title: Sync the site
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-009 Sync the site — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/syncSite/README.md) | **Analysis** | [Design](../../../design/use-cases/syncSite/README.md) | [Implementation](../../../implementation/use-cases/syncSite/README.md) | [Tests](../../../implementation/use-cases/syncSite/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/syncSite/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| SyncScreen | boundary | Shows the repository and the workflow and the result. |
| SyncStarter | control | Asks GitHub to dispatch the workflow. |
| Session | entity | The token and its permission. |
| Configuration | entity | The repository and the workflow of the site. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

Starting the workflow only asks; whether the site changes depends on the workflow and its own review rules.
