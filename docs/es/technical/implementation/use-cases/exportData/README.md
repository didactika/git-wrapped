---
id: UC-015
name: exportData
title: Exportar los datos a una base de datos
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-015 Exportar los datos a una base de datos — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/exportData/README.md) | [Análisis](../../../analysis/use-cases/exportData/README.md) | [Diseño](../../../design/use-cases/exportData/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/exportData/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/exportData/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| export (orden) | command | `packages/cli/src/cli.ts:129` |
| exportFromConfig | application | `packages/cli/src/export.ts:18` |
| AnalyticsSchema | core | `packages/core/src/analyticscfg.ts:11` |
| runExport | application | `packages/analytics/src/index.ts:40` |
| parseConnection | service | `packages/analytics/src/connection.ts:51` |
| buildModel | service | `packages/analytics/src/model.ts:32` |
| TABLES | schema | `packages/analytics/src/schema.ts:26` |
| SqlWriter | writer | `packages/analytics/src/writers/sql.ts:51` |
| MongoWriter | writer | `packages/analytics/src/writers/mongodb.ts:48` |
| Neo4jWriter | writer | `packages/analytics/src/writers/neo4j.ts:42` |
| graph | service | `packages/analytics/src/writers/graph.ts:18` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| pide la sección analytics, la instancia y un motor | Paso 1 | `packages/analytics/test/export.test.ts:20` |
| una instancia cifrada exige pedirlo expresamente | A2, RN-025 | `packages/analytics/test/export.test.ts:28` |
| cifra con certificado comprobado todo lo que no es el propio equipo | A3, RN-024 | `packages/analytics/test/connection.test.ts:12` |
| respeta exclude y people como el sitio | Pasos 2 y 3, RN-022 | `packages/analytics/test/model.test.ts:49` |
| nunca escribe una dirección de correo | RN-022 | `packages/analytics/test/model.test.ts:64` |
| una persona cambiada, otra quitada y un repositorio fuera | Paso 4, RN-023 | `packages/analytics/test/engines.it.ts:210` |
| credenciales erróneas: falla sin mostrar el secreto | A5 | `packages/analytics/test/engines.it.ts:241` |
| interrumpida a medias | A5 | `packages/analytics/test/engines.it.ts:270` |

Las pruebas de `engines.it.ts` se ejecutan contra servidores reales de los cuatro motores con `scripts/analytics-integration.sh`.
