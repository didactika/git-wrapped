---
id: UC-022
name: saveSettings
title: Save the settings
actor: Administrator
package: Administration
requirement: RF-023
entryPoints: "POST /admin/settings"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-022 Save the settings

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/saveSettings/README.md) | [Design](../../../design/use-cases/saveSettings/README.md) | [Implementation](../../../implementation/use-cases/saveSettings/README.md) | [Tests](../../../implementation/use-cases/saveSettings/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Administrator |
| Package | Administration |
| Goal | Save what an administrator edits, with its history. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-023 |
| Domain entities | Configuration |

## Context

An instance with a settings store keeps the editable part of its configuration in a private repository, a folder or a database. The administration saves each change there through the sign-in service.

## Preconditions

- The store is configured and holds its first settings.
- The administrator signed in with GitHub or GitLab.

## Postconditions

- Success: The store holds a new revision with the change, and the site is published again.
- Failure: Nothing is written and the change stays on the page.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Changes a value in the administration. | Waits a moment and sends the operations with the version in view. |
| 2 | — | Verifies the account and that it is an administrator. |
| 3 | — | Applies the operations and checks the result as a whole. |
| 4 | — | Writes one revision (a commit in a repository) and answers with the new version. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 2 | The account is not an administrator. | Refuses without reading the store. | End |
| A2 | 3 | The change affects who can see what and is not confirmed, or the sign-in is older than ten minutes. | Asks for the confirmation or a new sign-in. | Step 1 |
| A3 | 3 | No administrator who can sign in would remain, or the result is not valid. | Refuses. | End |
| A4 | 4 | Something else was saved in between. | Answers with the newer settings; the administrator keeps or discards their changes. | Step 1 |
| A5 | 1 | The administrator restores an entry of the history. | Saves its content again as the newest, after the checks of steps 2 and 3. | Step 4 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-043 | Only an administrator of the sign-in service, matched by numeric identifier and listed in the settings when they name administrators, reads or saves; only the editable keys are accepted and a save names the version it was made on. |
| RN-044 | A change of administrators or of accounts needs a confirmation and a sign-in of the last ten minutes, and always leaves an administrator who can sign in. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
