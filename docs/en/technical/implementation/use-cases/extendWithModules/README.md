---
id: UC-017
name: extendWithModules
title: Extend the site with a module
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-017 Extend the site with a module — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/extendWithModules/README.md) | [Analysis](../../../analysis/use-cases/extendWithModules/README.md) | [Design](../../../design/use-cases/extendWithModules/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/extendWithModules/README.md#tests) |

Design: [README](../../../design/use-cases/extendWithModules/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| defineModule | service | `packages/module-api/src/define.ts:11` |
| validateModule | service | `packages/module-api/src/validate.ts:119` |
| loadModules | service | `packages/cli/src/modules.ts:174` |
| forbiddenApis | service | `packages/cli/src/modules.ts:93` |
| runProviders | service | `packages/cli/src/modules.ts:225` |
| attachModuleData | service | `packages/cli/src/pipeline.ts:184` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| adds data, screens, rules and its own script and styles to the site | Step 2, 3 | `packages/cli/test/modules.test.ts:50` |
| accepts modules from the command line and options from the configuration | Step 1 | `packages/cli/test/modules.test.ts:68` |
| gives the data of each period to that period and to no other | RN-027 | `packages/cli/test/modules.test.ts:102` |
| rejects storage, network and dynamic code | A1 | `packages/cli/test/modules.test.ts:169` |
| runs the provider with no access to the process | RN-029 | `packages/cli/test/modules.test.ts:174` |
