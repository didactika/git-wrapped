---
id: UC-018
name: changeYear
title: Pasar al año nuevo
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-018 Pasar al año nuevo — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/changeYear/README.md) | [Análisis](../../../analysis/use-cases/changeYear/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/changeYear/README.md) | [Pruebas](../../../implementation/use-cases/changeYear/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/changeYear/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| resolvePeriod | núcleo | `packages/core/src/period.ts:31` |
| periodsFor | servicio | `packages/cli/src/pipeline.ts:171` |
| offeredBundles | núcleo | `packages/core/src/bundle.ts:86` |
| buildLive | servicio | `packages/web/src/live.ts:9` |

## Secuencia

![Pasar al año nuevo](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| resolvePeriod | Periodo de la configuración, fecha, zona horaria | Inicio, fin, etiqueta | — |
| offeredBundles | Wrapped de cada periodo | Los que tienen actividad y el actual | — |

## Datos que toca

| Dato | Operación |
| --- | --- |
| Archivos de las personas | Escritura con todos los periodos |
