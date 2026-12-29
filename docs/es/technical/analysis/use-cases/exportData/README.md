---
id: UC-015
name: exportData
title: Exportar los datos a una base de datos
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-015 Exportar los datos a una base de datos — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/exportData/README.md) | **Análisis** | [Diseño](../../../design/use-cases/exportData/README.md) | [Implementación](../../../implementation/use-cases/exportData/README.md) | [Pruebas](../../../implementation/use-cases/exportData/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/exportData/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| ExportCommand | boundary | La orden `export` y su salida. |
| Exporter | control | Comprueba la petición y coordina la recogida, el modelo y la escritura. |
| ModelBuilder | control | Convierte las personas y su actividad en entidades con claves estables. |
| DatabaseWriter | boundary | Escribe el modelo en un motor. |
| Configuration | entity | Da nombre a la instancia y a las variables de la conexión. |
| DataExport | entity | Los datos de una instancia dentro de la base de datos. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

La recogida y la unión de identidades son las de [Recoger los datos y construir el sitio](../collectAndBuildSite/README.md).
