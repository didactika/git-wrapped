---
id: UC-003
name: viewJourney
title: Ver mi trayectoria
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-003 Ver mi trayectoria — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/viewJourney/README.md) | [Análisis](../../../analysis/use-cases/viewJourney/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/viewJourney/README.md) | [Pruebas](../../../implementation/use-cases/viewJourney/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/viewJourney/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| Journey | vista | `packages/web/src/views/Journey.tsx:16` |
| Timeline | vista | `packages/web/src/views/home/Timeline.tsx:10` |
| BarChart | gráfico | `packages/web/src/charts/Bars.tsx:7` |
| StackedBars | gráfico | `packages/web/src/charts/Stacked.tsx:7` |
| summarize | servicio | `packages/web/src/stats/aggregate.ts:18` |
| compare | servicio | `packages/web/src/stats/aggregate.ts:90` |

## Secuencia

![Ver mi trayectoria](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| summarize | PersonFile | Un YearSummary por periodo | — |
| compare | Dos YearSummary | Filas con ambos valores y el cambio | — |

## Datos que toca

| Dato | Operación |
| --- | --- |
| PersonFile de la sesión (memoria) | Leer |
