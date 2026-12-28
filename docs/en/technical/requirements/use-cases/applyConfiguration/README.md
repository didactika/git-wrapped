---
id: UC-008
name: applyConfiguration
title: Apply the configuration changes
actor: Administrator
package: Administration
requirement: RF-008
entryPoints: "ConfigOutput (Copy, Download, Open a pull request)"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-008 Apply the configuration changes

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/applyConfiguration/README.md) | [Design](../../../design/use-cases/applyConfiguration/README.md) | [Implementation](../../../implementation/use-cases/applyConfiguration/README.md) | [Tests](../../../implementation/use-cases/applyConfiguration/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Administrator |
| Package | Administration |
| Goal | Take the YAML produced by an administration tab to the configuration file: by copying it, by downloading it or as a pull request that is not merged. |
| Type | Secondary, essential |
| Level | Subfunction |
| Requirement | RF-008 |
| Domain entities | Configuration, Session |

## Context

The administration tabs only produce YAML. Applying it is a separate step that always passes through a review.

## Preconditions

- A tab has produced a valid YAML.

## Postconditions

- Success: The YAML is on the clipboard or in a file, or a pull request is open with the merged configuration.
- Failure: A message names the reason and the YAML remains available to copy.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Selects **Copy** or **Download**. | Puts the YAML on the clipboard or saves `wrapped-changes.yml`. |
| 2 | Selects **Open a pull request** (GitHub session, repository known). | Reads the default branch and the configuration file, merges the changes keeping comments and other keys, creates a branch, commits the file and opens the pull request. |
| 3 | — | Shows "Pull request opened" with a link to it. Nothing is merged. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 2 | The session has no write permission yet. | The button asks to allow GitHub access and signs in again with the `repo` permission, returning to the same tab. | Step 2 |
| A2 | 2 | GitHub refuses or fails. | Shows the reason: unauthorized, forbidden, not found, branch exists, invalid file or network. | End |
| A3 | 2 | The session is a demo, GitLab or not from GitHub, or the repository is unknown. | Only copy and download are offered, with a hint to paste into the file. | Step 1 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-012 | A session lasts at most eight hours (or the life of the provider token if shorter), lives in the session storage of the tab and is cleared on sign-out. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
