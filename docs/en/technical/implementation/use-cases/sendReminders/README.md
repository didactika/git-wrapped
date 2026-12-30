---
id: UC-013
name: sendReminders
title: Send reminders
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-013 Send reminders — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/sendReminders/README.md) | [Analysis](../../../analysis/use-cases/sendReminders/README.md) | [Design](../../../design/use-cases/sendReminders/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/sendReminders/README.md#tests) |

Design: [README](../../../design/use-cases/sendReminders/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| reminders (command) | command | `packages/cli/src/cli.ts:103` |
| daysUntil | core | `packages/core/src/reminders.ts:6` |
| dueReminder | core | `packages/core/src/reminders.ts:23` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| computes the countdown and which notice is due | Steps 2 and 3 | `packages/collect/test/collect.test.ts:127` |
