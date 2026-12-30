---
id: UC-015
name: exportData
title: Export the data to a database
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-015 Export the data to a database — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/exportData/README.md) | [Analysis](../../../analysis/use-cases/exportData/README.md) | **Design** | [Implementation](../../../implementation/use-cases/exportData/README.md) | [Tests](../../../implementation/use-cases/exportData/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/exportData/README.md)

## Elements

| Design element | Kind | Code target |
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

## Sequence

![Export the data to a database](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| `git-wrapped export` | `--to`, `--config`, `--from-cache`, `--cache`, `--dry-run` | Records written per entity | Missing `analytics` or engine, unsafe address, encrypted instance not allowed, failure of the database |
| `Writer.write` | Neutral model | Counts | Foreign structure, newer structure, failure of the database |

## Data touched

| Data | Operation |
| --- | --- |
| `config/wrapped.yml` | Read |
| Dataset cache | Read with `--from-cache` |
| Tables, collections or nodes of the instance | Create, update, delete |

The drivers are bundled into `analytics.js`, next to the command line file, which only `export` loads. See [DEC-010](../../../quality/decisions/DEC-010.md).
