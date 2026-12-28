---
id: UC-005
name: reviewTeam
title: Revisar al equipo
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-005 Revisar al equipo — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/reviewTeam/README.md) | **Análisis** | [Diseño](../../../design/use-cases/reviewTeam/README.md) | [Implementación](../../../implementation/use-cases/reviewTeam/README.md) | [Pruebas](../../../implementation/use-cases/reviewTeam/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/reviewTeam/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| OverviewScreen | boundary | Filtros, totales, gráfico, tabla y panel. |
| OverviewController | control | Aplica los filtros a las filas del resumen y las suma. |
| Person | entity | Las filas del resumen. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

El resumen es de solo lectura y lista a las personas por orden alfabético a propósito.
