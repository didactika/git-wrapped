---
id: UC-013
name: sendReminders
title: Send reminders
actor: Scheduler
package: Publication
requirement: RF-012
entryPoints: "git-wrapped reminders"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-013 Send reminders

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/sendReminders/README.md) | [Design](../../../design/use-cases/sendReminders/README.md) | [Implementation](../../../implementation/use-cases/sendReminders/README.md) | [Tests](../../../implementation/use-cases/sendReminders/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Scheduler |
| Package | Publication |
| Goal | Tell a scheduled workflow how many days are left until the day the Wrapped is generated and which reminder is due today. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-012 |
| Domain entities | Reminder, Configuration |

## Context

The people who prepare the publication need warning before `publish_on`. The command only answers; the workflow that runs it decides how to warn (an issue, a message).

## Preconditions

- A valid configuration; `publish_on` set as `MM-DD` for a reminder to exist.

## Postconditions

- Success: The command prints `left`, `due`, `none` and `publish_on`.
- Failure: The command stops with a message that names the invalid reminder or configuration.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Runs `git-wrapped reminders` each day. | Reads and validates the configuration. |
| 2 | — | Computes the days until the next occurrence of `publish_on` (0 if it is today). |
| 3 | — | Compares them with the offsets of the list (default 30d, 14d, 7d, 3d, 2d, 1d; `d`, `w` and `m` are days, weeks and months of 30 days). |
| 4 | Acts on the output. | Prints `left`, `due` (the reminder that is due, or empty), `none` (true when nothing is due) and `publish_on`. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 2 | `publish_on` is not set. | Prints `left=`, `due=` and `none=true`. | End |
| A2 | 3 | An offset of `--remind` is not valid. | Stops with "Invalid reminder". | End |
| A3 | 2 | `--today` is given. | Uses that date instead of today, to try it. | Step 3 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-016 | A reminder is due when the days left until `publish_on` equal one of the offsets of the list (default 30, 14, 7, 3, 2 and 1 days). |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
