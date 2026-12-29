---
id: UC-017
name: extendWithModules
title: Extend the site with a module
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-017 Extend the site with a module — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/extendWithModules/README.md) | [Analysis](../../../analysis/use-cases/extendWithModules/README.md) | **Design** | [Implementation](../../../implementation/use-cases/extendWithModules/README.md) | [Tests](../../../implementation/use-cases/extendWithModules/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/extendWithModules/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| defineModule | service | `packages/module-api/src/define.ts:11` |
| validateModule | service | `packages/module-api/src/validate.ts:119` |
| loadModules | service | `packages/cli/src/modules.ts:174` |
| forbiddenApis | service | `packages/cli/src/modules.ts:93` |
| runProviders | service | `packages/cli/src/modules.ts:225` |
| attachModuleData | service | `packages/cli/src/pipeline.ts:178` |

## Sequence

![Extend the site with a module](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| loadModules | Paths of the modules | Code, styles, screens and rules | Compilation error, forbidden interface, invalid definition |
| runProviders | People, periods and input files | Data by period, person and module | Missing required file, data too large |

## Data touched

| Data | Operation |
| --- | --- |
| Input files of the repository | Read |
| `modules.js`, `modules.css`, files of the people | Written |
