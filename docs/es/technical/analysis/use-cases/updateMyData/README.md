---
id: UC-004
name: updateMyData
title: Actualizar mis datos
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-004 Actualizar mis datos — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/updateMyData/README.md) | **Análisis** | [Diseño](../../../design/use-cases/updateMyData/README.md) | [Implementación](../../../implementation/use-cases/updateMyData/README.md) | [Pruebas](../../../implementation/use-cases/updateMyData/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/updateMyData/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| UpdateCard | boundary | Ofrece la actualización, la opción privada y las organizaciones y muestra el avance y el resultado. |
| LiveUpdater | control | Lee GitHub y calcula un Wrapped para cada año. |
| Session | entity | Guarda el token de GitHub y sus permisos. |
| Wrapped | entity | El resultado que sustituye al cargado. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

El cálculo es el mismo que el de la compilación, de modo que las cifras coinciden; solo cambia el origen de los eventos.
