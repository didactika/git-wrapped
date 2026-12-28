---
id: UC-003
name: viewJourney
title: Ver mi trayectoria
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-003 Ver mi trayectoria — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/viewJourney/README.md) | **Análisis** | [Diseño](../../../design/use-cases/viewJourney/README.md) | [Implementación](../../../implementation/use-cases/viewJourney/README.md) | [Pruebas](../../../implementation/use-cases/viewJourney/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/viewJourney/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| JourneyScreen | boundary | Línea de tiempo, pestañas, gráficos, panel y comparación. |
| JourneyAnalyzer | control | Resume cada periodo y construye las series y la comparación. |
| Wrapped | entity | Los periodos de la persona. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

Todas las cifras proceden del Wrapped ya cargado; la trayectoria no lee ningún otro archivo.
