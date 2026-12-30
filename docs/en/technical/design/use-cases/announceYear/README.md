---
id: UC-021
name: announceYear
title: Announce an opened year
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-021 Announce an opened year: design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/announceYear/README.md) | [Analysis](../../../analysis/use-cases/announceYear/README.md) | **Design** | [Implementation](../../../implementation/use-cases/announceYear/README.md) | [Tests](../../../implementation/use-cases/announceYear/README.md#tests) |

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| notify (command) | command | `packages/cli/src/cli.ts:135` |
| notify | control | `packages/cli/src/notify.ts:147` |
| GitHub and GitLab boards | boundary | `packages/cli/src/notify.ts:55`, `packages/cli/src/notify.ts:96` |
| yearsToWaitFor, yearIsOpen, noticeText | core | `packages/core/src/notifications.ts:48` |

## Sequence

![Announce an opened year](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| `git-wrapped notify` | `--config`, `--dry-run` | A log line for each issue and notice | A channel that cannot be verified or reached |

## Data touched

| Data | Operation |
| --- | --- |
| Configuration and settings store | Read |
| Issues and comments of the platform | Read and create |
