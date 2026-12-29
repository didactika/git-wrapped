---
id: UC-016
name: designBadges
title: Diseñar insignias y arquetipos
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-016 Diseñar insignias y arquetipos — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/designBadges/README.md) | **Análisis** | [Diseño](../../../design/use-cases/designBadges/README.md) | [Implementación](../../../implementation/use-cases/designBadges/README.md) | [Pruebas](../../../implementation/use-cases/designBadges/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/designBadges/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| PantallaEstudio | boundary | Galería, editor, vista previa y diálogo de importación. |
| ControladorEstudio | control | Valida la regla, la evalúa y registra el cambio. |
| RulePack | entity | Las reglas vigentes. |
| Statistics | entity | Las cifras de las personas que usa la vista previa. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

Las reglas incorporadas no se editan nunca: un cambio es una regla con el mismo identificador en el archivo de reglas.
