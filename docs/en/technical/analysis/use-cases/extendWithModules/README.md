---
id: UC-017
name: extendWithModules
title: Extend the site with a module
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-017 Extend the site with a module — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/extendWithModules/README.md) | **Analysis** | [Design](../../../design/use-cases/extendWithModules/README.md) | [Implementation](../../../implementation/use-cases/extendWithModules/README.md) | [Tests](../../../implementation/use-cases/extendWithModules/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/extendWithModules/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| CommandLine | boundary | Receives the configuration and the modules. |
| ModuleLoader | control | Compiles, checks and validates the modules and runs their providers. |
| ModuleData | entity | Data of each person and period. |
| RulePack | entity | Rules of the engine plus those of the modules. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The provider receives only the declared inputs: no network, no environment and no tokens.
