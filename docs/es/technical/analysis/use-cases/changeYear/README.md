---
id: UC-018
name: changeYear
title: Pasar al año nuevo
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-018 Pasar al año nuevo — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/changeYear/README.md) | **Análisis** | [Diseño](../../../design/use-cases/changeYear/README.md) | [Implementación](../../../implementation/use-cases/changeYear/README.md) | [Pruebas](../../../implementation/use-cases/changeYear/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/changeYear/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| Programacion | boundary | Inicia la compilación. |
| ResolutorDePeriodo | control | Decide el año actual y los periodos de cada persona. |
| Period | entity | Inicio, fin y etiqueta. |
| Wrapped | entity | Uno por periodo. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

No se guarda nada sobre el cambio: cada compilación lo calcula a partir de la fecha.
