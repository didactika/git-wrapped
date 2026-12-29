---
id: UC-005
name: reviewTeam
title: Review the team
actor: Administrator
package: Administration
requirement: RF-005
entryPoints: "#/admin/overview"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-005 Review the team

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/reviewTeam/README.md) | [Design](../../../design/use-cases/reviewTeam/README.md) | [Implementation](../../../implementation/use-cases/reviewTeam/README.md) | [Tests](../../../implementation/use-cases/reviewTeam/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Administrator |
| Package | Administration |
| Goal | See everyone who contributed to the selected projects, with filters, totals, commits by month and a panel of details. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-005 |
| Domain entities | Person, ActivityEvent, Source |

## Context

An administrator needs to know who is in the instance and how much each project has moved, without ranking anyone.

## Preconditions

- The session has the administration role.
- The instance publishes `data/summary.json` or, when it is encrypted, the session can decrypt `data/admin/site.enc`, which holds it.

## Postconditions

- Success: The list and the totals reflect the filters; nothing changes in the data.
- Failure: The tab says that the instance does not publish a people summary.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Opens **Overview**. | Reads the summary (`data/summary.json`, or `data/admin/site.enc` decrypted on an encrypted instance) and shows the filters, the project buttons, the totals, the chart and the table. |
| 2 | Searches a person, sets the starting month or leaves projects out. | Recomputes the totals, the monthly chart and the table, always in alphabetical order. |
| 3 | Selects a person or a month. | Opens a panel with the details and arrows to the previous and next item. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | There is no summary, or the session cannot decrypt it. | Shows "This instance does not publish a people summary". | End |
| A2 | 2 | No person matches the filters. | Shows "Nobody matches" and offers to clear the filters. | Step 2 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-007 | Commit messages are never published as text and email addresses are never published. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
