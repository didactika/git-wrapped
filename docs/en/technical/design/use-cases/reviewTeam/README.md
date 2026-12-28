---
id: UC-005
name: reviewTeam
title: Review the team
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-005 Review the team — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/reviewTeam/README.md) | [Analysis](../../../analysis/use-cases/reviewTeam/README.md) | **Design** | [Implementation](../../../implementation/use-cases/reviewTeam/README.md) | [Tests](../../../implementation/use-cases/reviewTeam/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/reviewTeam/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| Overview | view | `packages/web/src/views/admin/Overview.tsx:12` |
| AdminHome | view | `packages/web/src/views/admin/AdminHome.tsx:10` |
| loadSummary | service | `packages/web/src/data.ts:18` |
| summarize (build) | build | `packages/cli/src/pipeline.ts:103` |

## Sequence

![Review the team](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| loadSummary | — | SummaryRow list or null | Missing file gives null |

## Data touched

| Data | Operation |
| --- | --- |
| `data/summary.json` | Read |
