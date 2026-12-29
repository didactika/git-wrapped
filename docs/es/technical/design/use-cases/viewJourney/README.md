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
| Journey | vista | `packages/web/src/views/Journey.tsx:12` |
| Explorer | vista | `packages/web/src/journey/Explorer.tsx:21` |
| Timeline | vista | `packages/web/src/views/home/Timeline.tsx:10` |
| CompareYears | vista | `packages/web/src/journey/Compare.tsx:17` |
| CatChart | gráfico | `packages/web/src/journey/CatChart.tsx:33` |
| summarize | servicio | `packages/web/src/stats/aggregate.ts:37` |
| compare | servicio | `packages/web/src/stats/aggregate.ts:95` |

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
