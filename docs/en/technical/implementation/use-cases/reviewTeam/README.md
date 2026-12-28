---
id: UC-005
name: reviewTeam
title: Review the team
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-005 Review the team — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/reviewTeam/README.md) | [Analysis](../../../analysis/use-cases/reviewTeam/README.md) | [Design](../../../design/use-cases/reviewTeam/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/reviewTeam/README.md#tests) |

Design: [README](../../../design/use-cases/reviewTeam/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| Overview | view | `packages/web/src/views/admin/Overview.tsx:12` |
| AdminHome | view | `packages/web/src/views/admin/AdminHome.tsx:10` |
| loadSummary | service | `packages/web/src/data.ts:18` |
| summarize | build | `packages/cli/src/pipeline.ts:103` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| ningún correo llega al sitio, ni con todas las personas colaboradoras de un repositorio local | RN-007 | `packages/cli/test/harden.test.ts:201` |
| una instancia cifrada escribe worker-accounts.json junto a las claves y no lo publica | A1 | `packages/cli/test/auth.test.ts:91` |
