---
id: UC-008
name: applyConfiguration
title: Aplicar los cambios de configuración
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-008 Aplicar los cambios de configuración — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/applyConfiguration/README.md) | **Análisis** | [Diseño](../../../design/use-cases/applyConfiguration/README.md) | [Implementación](../../../implementation/use-cases/applyConfiguration/README.md) | [Pruebas](../../../implementation/use-cases/applyConfiguration/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/applyConfiguration/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| ConfigOutput | boundary | Muestra el YAML y las formas de aplicarlo. |
| ConfigurationProposer | control | Fusiona los cambios en el archivo y abre la solicitud de cambios. |
| Configuration | entity | El archivo que recibe los cambios. |
| Session | entity | Guarda el token de GitHub y su permiso. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

La solicitud de cambios es el paso de revisión: este caso de uso nunca cambia la rama predeterminada.
