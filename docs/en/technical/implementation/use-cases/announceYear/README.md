---
id: UC-021
name: announceYear
title: Announce an opened year
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-021 Announce an opened year: implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/announceYear/README.md) | [Analysis](../../../analysis/use-cases/announceYear/README.md) | [Design](../../../design/use-cases/announceYear/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/announceYear/README.md#tests) |

## Code

| Element | Kind | Location |
| --- | --- | --- |
| notify (command) | command | `packages/cli/src/cli.ts:135` |
| notify | control | `packages/cli/src/notify.ts:147` |
| Rules of the years | core | `packages/core/src/notifications.ts:48` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| makes an issue for a closed year, announces it once when it opens and never one that was open at the start | Steps 3 and 4, A4 | `packages/cli/test/notify.test.ts:64` |
| prints in a dry run without contacting anybody | A2 | `packages/cli/test/notify.test.ts:150` |
