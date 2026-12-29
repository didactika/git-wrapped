---
id: UC-005
name: reviewTeam
title: Revisar al equipo
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-005 Revisar al equipo — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/reviewTeam/README.md) | [Análisis](../../../analysis/use-cases/reviewTeam/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/reviewTeam/README.md) | [Pruebas](../../../implementation/use-cases/reviewTeam/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/reviewTeam/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| Overview | vista | `packages/web/src/views/admin/People.tsx:20` |
| AdminHome | vista | `packages/web/src/views/admin/AdminHome.tsx:34` |
| loadSummary | servicio | `packages/web/src/data.ts:18` |
| summarize (build) | compilación | `packages/cli/src/pipeline.ts:235` |

## Secuencia

![Revisar al equipo](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| loadSummary | — | Lista de SummaryRow o null | Un archivo ausente da null |

## Datos que toca

| Dato | Operación |
| --- | --- |
| `data/summary.json` | Leer |
