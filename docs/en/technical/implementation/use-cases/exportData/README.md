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
| export (command) | command | `packages/cli/src/cli.ts:131` |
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

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| asks for the analytics section, the instance and an engine | Step 1 | `packages/analytics/test/export.test.ts:20` |
| an encrypted instance demands that it be asked for expressly | A2, RN-025 | `packages/analytics/test/export.test.ts:28` |
| encrypts with a verified certificate everything that is not this machine | A3, RN-024 | `packages/analytics/test/connection.test.ts:12` |
| respects exclude and people like the site, and does not write the user of those left out | Steps 2 and 3, RN-022 | `packages/analytics/test/model.test.ts:49` |
| never writes an e-mail address | RN-022 | `packages/analytics/test/model.test.ts:64` |
| one person changed, another removed and a repository left out: the same as loading from scratch, without touching the rest | Step 4, RN-023 | `packages/analytics/test/engines.it.ts:210` |
| wrong credentials: fails without showing the secret | A5 | `packages/analytics/test/engines.it.ts:241` |
| interrupted half way: the next run leaves the complete state | A5 | `packages/analytics/test/engines.it.ts:270` |

The tests in `engines.it.ts` run against real servers of the four engines with `scripts/analytics-integration.sh`.
