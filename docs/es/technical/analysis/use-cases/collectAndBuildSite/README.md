---
id: UC-010
name: collectAndBuildSite
title: Recoger los datos y construir el sitio
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-010 Recoger los datos y construir el sitio — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/collectAndBuildSite/README.md) | **Análisis** | [Diseño](../../../design/use-cases/collectAndBuildSite/README.md) | [Implementación](../../../implementation/use-cases/collectAndBuildSite/README.md) | [Pruebas](../../../implementation/use-cases/collectAndBuildSite/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/collectAndBuildSite/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| BuildCommand | boundary | La línea de órdenes, la Action y el script de sincronización. |
| PublicationController | control | Recoge, une, calcula, escribe y comprueba. |
| Configuration | entity | Qué leer y cómo. |
| Person | entity | Las personas formadas a partir de las cuentas. |
| Wrapped | entity | Lo que se calcula para cada persona y periodo. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

Recoger y calcular son pasos separados, de modo que se pueda reutilizar una recogida en caché (`--from-cache`).
