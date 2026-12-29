---
id: UC-020
name: keepClosedYears
title: Keep the closed years
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-020 Keep the closed years — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/keepClosedYears/README.md) | [Analysis](../../../analysis/use-cases/keepClosedYears/README.md) | [Design](../../../design/use-cases/keepClosedYears/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/keepClosedYears/README.md#tests) |

Design: [README](../../../design/use-cases/keepClosedYears/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| openArchive | service | `packages/cli/src/archive.ts:112` |
| syncArchive | service | `packages/cli/src/archive.ts:224` |
| restoreArchive | command | `packages/cli/src/archive-branch.ts:14` |
| keepYears | build | `packages/cli/src/pipeline.ts:385` |
| STATS_VERSION | constant | `packages/core/src/stats.ts` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| keeps the closed years and publishes them when the sources no longer give them | Main flow | `packages/cli/test/archive.test.ts:51` |
| wins over the sources until a rebuild is asked for | A3, RN-028 | `packages/cli/test/archive.test.ts:63` |
| a wrong key stops the build and overwrites nothing | A1 | `packages/cli/test/archive.test.ts:140` |
| a new master key with the previous one encrypts everything again | A2 | `packages/cli/test/archive.test.ts:164` |
| does not publish who was taken out of “people” | A5 | `packages/cli/test/archive.test.ts:99` |
| is one commit with no history, replaced only over the one the build read | Step 4 | `packages/cli/test/archive.test.ts:261` |
