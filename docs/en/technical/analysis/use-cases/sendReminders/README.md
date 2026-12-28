---
id: UC-013
name: sendReminders
title: Send reminders
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-013 Send reminders — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/sendReminders/README.md) | **Analysis** | [Design](../../../design/use-cases/sendReminders/README.md) | [Implementation](../../../implementation/use-cases/sendReminders/README.md) | [Tests](../../../implementation/use-cases/sendReminders/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/sendReminders/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| BuildCommand | boundary | The `reminders` command and its output. |
| ReminderChecker | control | Counts the days and finds the reminder that is due. |
| Reminder | entity | The offsets before `publish_on`. |
| Configuration | entity | Holds `publish_on`. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The command has no side effect: it never sends anything.
