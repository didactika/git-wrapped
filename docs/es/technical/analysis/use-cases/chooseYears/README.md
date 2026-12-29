---
id: UC-019
name: chooseYears
title: Elegir los años publicados
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-019 Elegir los años publicados — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/chooseYears/README.md) | **Análisis** | [Diseño](../../../design/use-cases/chooseYears/README.md) | [Implementación](../../../implementation/use-cases/chooseYears/README.md) | [Pruebas](../../../implementation/use-cases/chooseYears/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/chooseYears/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| YearsScreen | boundary | Muestra la regla y los años, y recoge la elección. |
| YearsRules | control | Determina el estado de cada año y escribe la regla. |
| Configuration | entity | La clave `years` de la instancia. |
| SiteFigures | entity | Personas con actividad y estado del archivo de cada año. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

El navegador y la compilación aplican la misma regla para decidir si un año se publica.
