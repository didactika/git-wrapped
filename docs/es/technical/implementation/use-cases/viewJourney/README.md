---
id: UC-003
name: viewJourney
title: Ver mi trayectoria
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-003 Ver mi trayectoria — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/viewJourney/README.md) | [Análisis](../../../analysis/use-cases/viewJourney/README.md) | [Diseño](../../../design/use-cases/viewJourney/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/viewJourney/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/viewJourney/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| Journey | vista | `packages/web/src/views/Journey.tsx:16` |
| Trends | vista | `packages/web/src/views/Journey.tsx:39` |
| Compare | vista | `packages/web/src/views/Journey.tsx:131` |
| summarize | servicio | `packages/web/src/stats/aggregate.ts:18` |
| change | servicio | `packages/web/src/stats/aggregate.ts:42` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| measures change, with no percentage from zero | Paso 4 | `packages/web/test/stats.test.ts:14` |
| joins the months of the chosen years in time order | Paso 2 | `packages/web/test/stats.test.ts:15` |
| groups the less used languages and keeps every row at 100 | Paso 2 | `packages/web/test/stats.test.ts:20` |
| filters by repository | Paso 2 | `packages/web/test/stats.test.ts:25` |
| compares two years side by side | Paso 4 | `packages/web/test/stats.test.ts:29` |
