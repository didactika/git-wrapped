---
id: UC-017
name: extendWithModules
title: Ampliar el sitio con un módulo
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-017 Ampliar el sitio con un módulo — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/extendWithModules/README.md) | [Análisis](../../../analysis/use-cases/extendWithModules/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/extendWithModules/README.md) | [Pruebas](../../../implementation/use-cases/extendWithModules/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/extendWithModules/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| defineModule | servicio | `packages/module-api/src/define.ts:11` |
| validateModule | servicio | `packages/module-api/src/validate.ts:119` |
| loadModules | servicio | `packages/cli/src/modules.ts:174` |
| forbiddenApis | servicio | `packages/cli/src/modules.ts:93` |
| runProviders | servicio | `packages/cli/src/modules.ts:225` |
| attachModuleData | servicio | `packages/cli/src/pipeline.ts:184` |

## Secuencia

![Ampliar el sitio con un módulo](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| loadModules | Rutas de los módulos | Código, estilos, pantallas y reglas | Error de compilación, interfaz prohibida, definición no válida |
| runProviders | Personas, periodos y archivos de entrada | Datos por periodo, persona y módulo | Falta un archivo obligatorio, datos demasiado grandes |

## Datos que toca

| Dato | Operación |
| --- | --- |
| Archivos de entrada del repositorio | Lectura |
| `modules.js`, `modules.css`, archivos de las personas | Escritura |
