---
id: UC-013
name: sendReminders
title: Send reminders
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-013 Send reminders — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/sendReminders/README.md) | [Analysis](../../../analysis/use-cases/sendReminders/README.md) | **Design** | [Implementation](../../../implementation/use-cases/sendReminders/README.md) | [Tests](../../../implementation/use-cases/sendReminders/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/sendReminders/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| reminders (command) | command | `packages/cli/src/cli.ts:101` |
| daysUntil | core | `packages/core/src/reminders.ts:6` |
| offsetDays | core | `packages/core/src/reminders.ts:15` |
| dueReminder | core | `packages/core/src/reminders.ts:23` |
| DEFAULT_REMINDERS | core | `packages/core/src/reminders.ts:27` |

## Sequence

![Send reminders](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| `git-wrapped reminders` | `--config`, `--remind`, `--today` | Lines `left=`, `due=`, `none=`, `publish_on=` | Invalid reminder or configuration |

## Data touched

| Data | Operation |
| --- | --- |
| `config/wrapped.yml` | Read |
