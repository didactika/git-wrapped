---
id: UC-020
name: keepClosedYears
title: Keep the closed years
actor: Scheduler
package: Publication
requirement: RF-021
entryPoints: "git-wrapped build"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-020 Keep the closed years

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/keepClosedYears/README.md) | [Design](../../../design/use-cases/keepClosedYears/README.md) | [Implementation](../../../implementation/use-cases/keepClosedYears/README.md) | [Tests](../../../implementation/use-cases/keepClosedYears/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Scheduler |
| Package | Publication |
| Goal | Keep what was computed about each closed year, so it outlives its sources. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-021 |
| Domain entities | Person, Wrapped, ArchivedYear, Configuration |

## Context

Repositories are deleted, credentials expire and accounts change. The archive holds the computed Wrapped of each person and closed year, and the build publishes it from there.

## Preconditions

- The configuration has the `archive` key, a calendar-year period and `history: all`.
- An encrypted instance has its master key.

## Postconditions

- Success: Every closed year with activity is in the archive and the site publishes the archived figures.
- Failure: Nothing of the archive changes and the build stops with the reason.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Starts a build. | Brings the archive (in GitHub Actions, from the branch `wrapped-archive`) and checks every file of it. |
| 2 | — | Reads all the sources and notes whether something that counts in the figures could not be read. |
| 3 | — | For each person and closed year, takes the archived entry, or computes and adds one. |
| 4 | — | Writes the site and then the archive. In GitHub Actions a second job replaces the branch with a single commit. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | The branch exists and cannot be read, or a file is missing, altered or of another key. | Stops and names the reason; nothing is overwritten. | End |
| A2 | 1 | The master key has changed and `WRAPPED_MASTER_KEY_PREVIOUS` is given. | Opens the archive with the earlier key and encrypts it again with the new one. | Step 2 |
| A3 | 3 | A rebuild is asked for and the sources give less than the archive holds. | Keeps the archived entry, unless `--force` is given. | Step 3 |
| A7 | 3 | An entry is marked as incomplete and the sources give no less than it holds. | Replaces it without being asked; it stays marked while something cannot be read. | Step 3 |
| A4 | 3 | An entry was computed with other statistics or inputs. | Publishes it and reports the years affected. | Step 3 |
| A5 | 3 | A person is excluded or no longer in `people`. | Neither publishes nor counts them and reports how many there are. With `--forget`, deletes their years. | Step 3 |
| A6 | 3 | A plain archive in a repository that others can read, with data that is not only public. | Stops with the reason. | End |

## Business rules

| ID | Rule |
| --- | --- |
| RN-037 | A closed year of a person is archived once; from then on the archive is what is published, until a rebuild is asked for. A rebuild that would lose data needs `--force`. An entry computed when not everything could be read is marked as incomplete and replaced when a build reads no less. |
| RN-038 | On an encrypted instance each entry of the archive has a key derived from the master key, the person and the year, and an opaque name. A file that does not open or validate stops the build. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)
