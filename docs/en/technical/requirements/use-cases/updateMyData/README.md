---
id: UC-004
name: updateMyData
title: Update my data
actor: Person
package: Wrapped
requirement: RF-004
entryPoints: "#/home (Update my data)"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-004 Update my data

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/updateMyData/README.md) | [Design](../../../design/use-cases/updateMyData/README.md) | [Implementation](../../../implementation/use-cases/updateMyData/README.md) | [Tests](../../../implementation/use-cases/updateMyData/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Person |
| Package | Wrapped |
| Goal | Recompute the Wrapped in the browser with the GitHub account, including private repositories and organizations if wanted. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-004 |
| Domain entities | Wrapped, Session, ActivityEvent, Period |

## Context

The published Wrapped is as old as the last build, and it may not contain private work. A person can compute their own Wrapped now without anything leaving the browser.

## Preconditions

- The session comes from a GitHub sign-in.

## Postconditions

- Success: The Wrapped of every year found replaces the loaded one in the tab, marked as updated now; nothing is stored.
- Failure: The card says the update did not finish and offers to try again or to sign in again; the published Wrapped stays.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Selects **Update my data**. | Reads the viewer, their repositories and the organizations written, with the GitHub token of the session, and reports progress. |
| 2 | — | Computes a Wrapped for every calendar year with activity and chooses the current one by the date in the time zone of the configuration (RN-026). |
| 3 | — | Replaces the Wrapped in memory, says how many periods were calculated and offers **Open**. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | The visitor wants private repositories and the sign-in is an OAuth one. | **Include my private repositories** signs in again asking for the `repo` permission. | Step 1 |
| A2 | 1 | The visitor writes organizations. | Their repositories are read as well. | Step 2 |
| A3 | 1 | GitHub answers 401 or 403. | Shows "GitHub rejected the access" with **Sign in again**. | End |
| A4 | 1 | Any other failure. | Shows "The update did not finish" with **Try again**. | End |
| A5 | 1 | The session is GitLab, a personal link or a demo. | The card explains that live updates need a GitHub sign-in and offers nothing to run. | End |

## Business rules

| ID | Rule |
| --- | --- |
| RN-017 | A live update is computed in the browser from the GitHub token of the session and is never stored or sent anywhere else. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
