---
id: UC-015
name: exportData
title: Exportar los datos a una base de datos
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-015 Exportar los datos a una base de datos — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/exportData/README.md) | [Análisis](../../../analysis/use-cases/exportData/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/exportData/README.md) | [Pruebas](../../../implementation/use-cases/exportData/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/exportData/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| export (orden) | command | `packages/cli/src/cli.ts:131` |
| exportFromConfig | application | `packages/cli/src/export.ts:18` |
| AnalyticsSchema | core | `packages/core/src/analyticscfg.ts:11` |
| runExport | application | `packages/analytics/src/index.ts:40` |
| parseConnection | service | `packages/analytics/src/connection.ts:55` |
| buildModel | service | `packages/analytics/src/model.ts:32` |
| TABLES | schema | `packages/analytics/src/schema.ts:26` |
| SqlWriter | writer | `packages/analytics/src/writers/sql.ts:51` |
| MongoWriter | writer | `packages/analytics/src/writers/mongodb.ts:48` |
| Neo4jWriter | writer | `packages/analytics/src/writers/neo4j.ts:42` |
| graph | service | `packages/analytics/src/writers/graph.ts:18` |

## Secuencia

![Exportar los datos a una base de datos](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| `git-wrapped export` | `--to`, `--config`, `--from-cache`, `--cache`, `--dry-run` | Registros escritos por entidad | Falta `analytics` o el motor, dirección insegura, instancia cifrada sin permiso, fallo de la base de datos |
| `Writer.write` | Modelo neutro | Totales | Estructura ajena, estructura más reciente, fallo de la base de datos |

## Datos que toca

| Dato | Operación |
| --- | --- |
| `config/wrapped.yml` | Lectura |
| Caché de datos | Lectura con `--from-cache` |
| Tablas, colecciones o nodos de la instancia | Creación, actualización y borrado |

Los controladores se empaquetan en `analytics.js`, junto al archivo de la línea de órdenes, que solo carga `export`. Véase [DEC-010](../../../quality/decisions/DEC-010.md).
