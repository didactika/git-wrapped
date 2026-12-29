---
id: UC-020
name: keepClosedYears
title: Keep the closed years
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-020 Keep the closed years — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/keepClosedYears/README.md) | [Analysis](../../../analysis/use-cases/keepClosedYears/README.md) | **Design** | [Implementation](../../../implementation/use-cases/keepClosedYears/README.md) | [Tests](../../../implementation/use-cases/keepClosedYears/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/keepClosedYears/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| restoreArchive | read-only step of the Action | `packages/cli/src/archive-branch.ts:14` |
| openArchive, syncArchive | service | `packages/cli/src/archive.ts:109` |
| keepYears, bundlesFor | build | `packages/cli/src/pipeline.ts:384` |
| keep-archive | workflow job with write access | `deploy/github/wrapped-with-archive.yml` |

## Sequence

![Keep the closed years](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| openArchive | folder, encryption, master key, earlier key | entries of the archive | missing, altered, another key, plain over encrypted |
| syncArchive | people, rebuild, force, forget | archived years of each person, state of each year, save | none |
| restoreArchive | configuration, repository | folder and commit read | branch that cannot be read |

## Data touched

| Data | Operation |
| --- | --- |
| Entries of the archive and their index | Create, read, replace, delete |
| Branch `wrapped-archive` | Replace with one commit |
