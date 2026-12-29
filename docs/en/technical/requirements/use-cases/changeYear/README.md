---
id: UC-018
name: changeYear
title: Move to the new year
actor: Scheduler
package: Publication
requirement: RF-018
entryPoints: "period.rollover"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-018 Move to the new year

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/changeYear/README.md) | [Design](../../../design/use-cases/changeYear/README.md) | [Implementation](../../../implementation/use-cases/changeYear/README.md) | [Tests](../../../implementation/use-cases/changeYear/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Scheduler |
| Package | Publication |
| Goal | Keep the year that has just ended as the current Wrapped until the day of the change, and then make the new year the current one. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-018 |
| Domain entities | Configuration, Period, Wrapped |

## Context

With a calendar-year period and no year written in the configuration, the year of the current Wrapped follows the date of the build.

## Preconditions

- `period.mode` is `calendar-year` and `period.year` is not set.

## Postconditions

- Success: Every Wrapped of the site has the year that the rule gives as its current one, and the earlier years stay available.
- Failure: The build fails and the previous site stays.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Starts a build. | Takes the day in the time zone of the configuration. |
| 2 | — | Takes the earlier year while the day is before `period.rollover`, and the new year from that day on. |
| 3 | — | Builds the Wrapped of the current period and of each earlier year with activity. |
| 4 | — | Publishes the site; the live update in the browser follows the same rule. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 2 | `period.year` is written. | Uses that year whatever the date. | Step 3 |
| A2 | 3 | The current period has no activity for a person. | Offers the latest year with activity as the current one. | Step 4 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-026 | With a calendar-year period and no year in the configuration, the year that has just ended remains current until the day of `period.rollover` (1 February by default) of the next year, counted in the time zone of the configuration. |
| RN-031 | A period without activity is not offered; when the current one has none, the latest earlier one with activity is the current one. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
