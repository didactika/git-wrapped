---
id: UC-015
name: exportData
title: Export the data to a database
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-015 Export the data to a database — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/exportData/README.md) | [Analysis](../../../analysis/use-cases/exportData/README.md) | [Design](../../../design/use-cases/exportData/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/exportData/README.md#tests) |

Design: [README](../../../design/use-cases/exportData/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| export (command) | command | `packages/cli/src/cli.ts:116` |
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

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| pide la sección analytics, la instancia y un motor | Step 1 | `packages/analytics/test/export.test.ts:20` |
| una instancia cifrada exige pedirlo expresamente | A2, RN-025 | `packages/analytics/test/export.test.ts:28` |
| cifra con certificado comprobado todo lo que no es el propio equipo | A3, RN-024 | `packages/analytics/test/connection.test.ts:12` |
| respeta exclude y people como el sitio | Steps 2 and 3, RN-022 | `packages/analytics/test/model.test.ts:49` |
| nunca escribe una dirección de correo | RN-022 | `packages/analytics/test/model.test.ts:64` |
| una persona cambiada, otra quitada y un repositorio fuera | Step 4, RN-023 | `packages/analytics/test/engines.it.ts:210` |
| credenciales erróneas: falla sin mostrar el secreto | A5 | `packages/analytics/test/engines.it.ts:241` |
| interrumpida a medias | A5 | `packages/analytics/test/engines.it.ts:270` |

The tests in `engines.it.ts` run against real servers of the four engines with `scripts/analytics-integration.sh`.
