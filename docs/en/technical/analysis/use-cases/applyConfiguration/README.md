---
id: UC-008
name: applyConfiguration
title: Apply the configuration changes
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-008 Apply the configuration changes — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/applyConfiguration/README.md) | **Analysis** | [Design](../../../design/use-cases/applyConfiguration/README.md) | [Implementation](../../../implementation/use-cases/applyConfiguration/README.md) | [Tests](../../../implementation/use-cases/applyConfiguration/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/applyConfiguration/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| ConfigOutput | boundary | Shows the YAML and the ways to apply it. |
| ConfigurationProposer | control | Merges the changes into the file and opens the pull request. |
| Configuration | entity | The file that receives the changes. |
| Session | entity | Holds the GitHub token and its permission. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The pull request is the review step: this use case never changes the default branch.
