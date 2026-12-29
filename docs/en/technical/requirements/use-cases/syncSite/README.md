---
id: UC-009
name: syncSite
title: Sync the site
actor: Administrator
package: Administration
requirement: RF-009
entryPoints: "#/admin/sync"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-009 Sync the site

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/syncSite/README.md) | [Design](../../../design/use-cases/syncSite/README.md) | [Implementation](../../../implementation/use-cases/syncSite/README.md) | [Tests](../../../implementation/use-cases/syncSite/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Administrator |
| Package | Administration |
| Goal | Start the publication workflow of the repository so that the site is built and published again. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-009 |
| Domain entities | Configuration, Session |

## Context

After a configuration change is merged, or when the data should be read again, an administrator does not need to leave the site to start the workflow.

## Preconditions

- The session comes from GitHub, has the administration role and write access to the repository.
- The site knows its repository and workflow (`repository`, `workflow` in `data/config.json`).

## Postconditions

- Success: A run of the workflow starts on the default branch and the page links to the runs.
- Failure: A message names the reason and nothing is started.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Opens **Sync**. | Shows the repository, the workflow and when the data was generated. |
| 2 | Selects **Sync now**. | Reads the default branch of the repository and asks GitHub to dispatch the workflow on it, with the token of the administrator. |
| 3 | — | Shows "Synchronization started" with **View runs**. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | The session is a demo. | Shows "Not available in the demo". | End |
| A2 | 1 | The session is not from GitHub. | Shows "GitHub account needed". | End |
| A3 | 1 | The site does not know its repository. | Shows "Repository not configured". | End |
| A4 | 2 | The session has no write permission yet. | The button asks to allow GitHub access, signs in again with the `repo` permission and returns to the tab. | Step 2 |
| A5 | 2 | GitHub refuses or fails. | Shows the reason: unauthorized, forbidden, not found, the workflow has no `workflow_dispatch`, or network. | End |

## Business rules

| ID | Rule |
| --- | --- |
| RN-012 | A session lasts at most eight hours (or the life of the provider token if shorter), lives in the session storage of the tab and is cleared on sign-out. |
| RN-013 | An account is an administrator when the key service says so or, on an instance without encryption, when its login is in `admins` (`login` for github.com, `host/login` for any other). Only the listed account administers, not the other accounts of the same person. On an encrypted instance with `admin_by_link`, a personal link also administers when the file it opens says so, which the build writes for a person with any account in `admins`. Demo visitors get exactly the role they chose. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
