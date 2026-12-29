---
id: UC-004
name: updateMyData
title: Update my data
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-004 Update my data — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/updateMyData/README.md) | [Analysis](../../../analysis/use-cases/updateMyData/README.md) | [Design](../../../design/use-cases/updateMyData/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/updateMyData/README.md#tests) |

Design: [README](../../../design/use-cases/updateMyData/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| UpdateCard | view | `packages/web/src/views/home/UpdateCard.tsx:12` |
| buildLive | service | `packages/web/src/live.ts:9` |
| collectViewer | collector | `packages/collect/src/github.ts:201` |
| GITHUB_PRIVATE_SCOPE | constant | `packages/web/src/auth/oauth.ts:14` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| tells GitHub App tokens (no scopes) from OAuth tokens | A1 | `packages/web/test/auth.test.ts:163` |
| atribuye commits, PR y revisiones por usuario y filtra repositorios privados | Step 1 | `packages/collect/test/collect.test.ts:14` |
