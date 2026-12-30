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
| People | view | `packages/web/src/views/admin/People.tsx:20` |
| AdminHome | view | `packages/web/src/views/admin/AdminHome.tsx:34` |
| loadSummary | service | `packages/web/src/data.ts:19` |
| summarize | build | `packages/cli/src/pipeline.ts:232` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| no e-mail reaches the site, not even with all contributors of a local repository | RN-007 | `packages/cli/test/harden.test.ts:219` |
| an encrypted instance writes worker-accounts.json next to the keys and does not publish it | A1 | `packages/cli/test/auth.test.ts:97` |
