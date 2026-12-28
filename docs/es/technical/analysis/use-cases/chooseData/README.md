---
id: UC-006
name: chooseData
title: Elegir los datos y diseñar insignias
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Elegir los datos y diseñar insignias — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/chooseData/README.md) | **Análisis** | [Diseño](../../../design/use-cases/chooseData/README.md) | [Implementación](../../../implementation/use-cases/chooseData/README.md) | [Pruebas](../../../implementation/use-cases/chooseData/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/chooseData/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| DataScreen | boundary | Campos, mensajes de validación y vista previa. |
| ConfigurationController | control | Valida los campos, construye el cambio y evalúa la insignia con las personas. |
| Configuration | entity | Las opciones que se editan. |
| Badge | entity | La regla que se diseña. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

El esquema es el de la compilación, de modo que lo que acepta la página lo acepta la compilación.
