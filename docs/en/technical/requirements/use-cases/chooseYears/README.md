---
id: UC-019
name: chooseYears
title: Choose the published years
actor: Administrator
package: Administration
requirement: RF-020
entryPoints: "#/admin/years"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-019 Choose the published years

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/chooseYears/README.md) | [Design](../../../design/use-cases/chooseYears/README.md) | [Implementation](../../../implementation/use-cases/chooseYears/README.md) | [Tests](../../../implementation/use-cases/chooseYears/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Administrator |
| Package | Administration |
| Goal | Choose which years the site publishes. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-020 |
| Domain entities | Configuration, Period, Wrapped, ArchivedYear |

## Context

A team with several years of activity decides which of them its members see, and whether the following ones are published by themselves.

## Preconditions

- The session has the administration role.
- The period of the instance is the calendar year.

## Postconditions

- Success: The change of the `years` key is among the pending changes and applies with the next build.
- Failure: The configuration does not change.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Opens **Years**. | Shows the rule and every year with its state, its people and, where it applies, its archive state. |
| 2 | Chooses which years, or switches one year. | Shows the new state of each year and a summary of the years gained and lost. |
| 3 | Applies the pending changes. | Continues in UC-008. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | The period is not the calendar year. | Says that years can only be chosen with the calendar year. | End |
| A2 | 2 | The rule does not reach a year. | Its switch is disabled and the page says why. | Step 2 |
| A3 | 2 | The number of the rule is not valid. | Shows the error and keeps the rule. | Step 2 |
| A4 | 2 | An administrator of an encrypted instance opens the preview of a hidden year. | Shows their own Wrapped of that year. | Step 1 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-020 | With `years`, a year is published when it is enabled, or when it is one of the following years and its generation day has arrived, and it is not closed. A hidden year is in no published file; on an encrypted instance an administrator receives a preview of their own. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
