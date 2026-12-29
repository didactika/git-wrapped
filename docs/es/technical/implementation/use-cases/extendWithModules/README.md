---
id: UC-017
name: extendWithModules
title: Ampliar el sitio con un módulo
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-017 Ampliar el sitio con un módulo — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/extendWithModules/README.md) | [Análisis](../../../analysis/use-cases/extendWithModules/README.md) | [Diseño](../../../design/use-cases/extendWithModules/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/extendWithModules/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/extendWithModules/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| defineModule | servicio | `packages/module-api/src/define.ts:11` |
| validateModule | servicio | `packages/module-api/src/validate.ts:119` |
| loadModules | servicio | `packages/cli/src/modules.ts:174` |
| forbiddenApis | servicio | `packages/cli/src/modules.ts:93` |
| runProviders | servicio | `packages/cli/src/modules.ts:225` |
| attachModuleData | servicio | `packages/cli/src/pipeline.ts:184` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| adds data, screens, rules and its own script and styles to the site | Paso 2, 3 | `packages/cli/test/modules.test.ts:50` |
| accepts modules from the command line and options from the configuration | Paso 1 | `packages/cli/test/modules.test.ts:68` |
| gives the data of each period to that period and to no other | RN-027 | `packages/cli/test/modules.test.ts:102` |
| rejects storage, network and dynamic code | A1 | `packages/cli/test/modules.test.ts:169` |
| runs the provider with no access to the process | RN-029 | `packages/cli/test/modules.test.ts:174` |
