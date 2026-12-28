---
id: UC-004
name: updateMyData
title: Update my data
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-004 Update my data — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/updateMyData/README.md) | [Analysis](../../../analysis/use-cases/updateMyData/README.md) | **Design** | [Implementation](../../../implementation/use-cases/updateMyData/README.md) | [Tests](../../../implementation/use-cases/updateMyData/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/updateMyData/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| UpdateCard | view | `packages/web/src/views/home/UpdateCard.tsx:12` |
| buildLive | service | `packages/web/src/live.ts:6` |
| collectViewer | collector | `packages/collect/src/github.ts:201` |
| buildBundle | core | `packages/core/src/bundle.ts:74` |
| hasScope, isAppToken | service | `packages/web/src/auth/session.ts:73` |

## Sequence

![Update my data](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| buildLive | GitHub token, organizations, progress callback | PersonFile with a Wrapped per year | Network and HTTP errors; 401 and 403 are told apart |

## Data touched

| Data | Operation |
| --- | --- |
| PersonFile in memory (`setLive`) | Replace |
| GitHub API (viewer data) | Read |
