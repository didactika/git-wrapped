---
id: UC-002
name: viewMyWrapped
title: Ver mi Wrapped
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-002 Ver mi Wrapped — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/viewMyWrapped/README.md) | **Análisis** | [Diseño](../../../design/use-cases/viewMyWrapped/README.md) | [Implementación](../../../implementation/use-cases/viewMyWrapped/README.md) | [Pruebas](../../../implementation/use-cases/viewMyWrapped/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/viewMyWrapped/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| CoverScreen | boundary | Saluda, permite elegir el año y ofrece la historia, la trayectoria y la actualización. |
| StoryPlayer | boundary | Reproduce las pantallas, los detalles y el sonido. |
| WrappedController | control | Carga el Wrapped de la cuenta y alimenta al reproductor. |
| Wrapped | entity | El resumen del año de la persona. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

Las pantallas que recibe una persona se fijan al construir el Wrapped, no al reproducirlo.
