---
id: UC-021
name: announceYear
title: Announce an opened year
actor: Scheduler
package: Publication
requirement: RF-022
entryPoints: "git-wrapped notify"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-021 Announce an opened year

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/announceYear/README.md) | [Design](../../../design/use-cases/announceYear/README.md) | [Implementation](../../../implementation/use-cases/announceYear/README.md) | [Tests](../../../implementation/use-cases/announceYear/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Scheduler |
| Package | Publication |
| Goal | Tell the people who subscribed that the Wrapped of a year is open. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-022 |
| Domain entities | Configuration |

## Context

While a year is closed, an issue of that year exists on GitHub or GitLab for people to subscribe to. After a publication, the command posts one comment on it when the year has opened.

## Preconditions

- `notifications` is configured and `notify.enabled` is `true`.
- The token of each channel is that of an application or of a project or group access token.

## Postconditions

- Success: Each year still closed has an issue, and each opened year with an issue made while it was closed has one notice.
- Failure: The command names every channel that could not send and ends with an error.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Runs `git-wrapped notify` after a publication. | Reads the configuration. |
| 2 | — | Verifies the identity of the token of each channel. |
| 3 | — | Creates the issue of every year still closed that has none. |
| 4 | — | For every opened year with an issue and no notice, posts the notice with the year and the address of the site. |
| 5 | — | Sends the notice to the webhook, once, from the first issue channel. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | The notices are off or the site is a demonstration. | Says that nothing is sent. | End |
| A2 | 1 | `--dry-run` is given. | Prints what would be sent and contacts nobody. | End |
| A3 | 2 | The identity or the role of the token cannot be verified. | Sends nothing through that channel. | Step 2 of the next channel |
| A4 | 4 | The record of the notice already exists. | Posts nothing. | Step 4 of the next year |

## Business rules

| ID | Rule |
| --- | --- |
| RN-040 | A notice that a year is open is sent only with `notifications` configured and `notify.enabled`, on an issue of the year that was made while the year was closed, only once and no later than seven days after its generation day. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)
