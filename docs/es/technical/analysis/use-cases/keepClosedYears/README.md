---
id: UC-020
name: keepClosedYears
title: Conservar los años cerrados
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-020 Conservar los años cerrados — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/keepClosedYears/README.md) | **Análisis** | [Diseño](../../../design/use-cases/keepClosedYears/README.md) | [Implementación](../../../implementation/use-cases/keepClosedYears/README.md) | [Pruebas](../../../implementation/use-cases/keepClosedYears/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/keepClosedYears/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| Build | boundary | Recibe las opciones de la ejecución e informa de lo ocurrido. |
| ArchiveStore | boundary | Trae, comprueba y escribe los ficheros del archivo. |
| ArchiveReconciler | control | Decide, por cada persona y año, qué se publica y qué se guarda. |
| ArchivedYear | entity | Lo calculado sobre una persona y un año cerrado, con su versión de estadísticas y sus datos de entrada. |
| Configuration | entity | Las claves `archive`, `people`, `exclude` y `encrypt`. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

Escribir la rama está separado de calcular: la parte con acceso de escritura no ejecuta nada del motor.
