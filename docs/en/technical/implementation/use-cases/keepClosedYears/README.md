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
| openArchive | service | `packages/cli/src/archive.ts:109` |
| syncArchive | service | `packages/cli/src/archive.ts:212` |
| restoreArchive | command | `packages/cli/src/archive-branch.ts:14` |
| keepYears | build | `packages/cli/src/pipeline.ts:384` |
| STATS_VERSION | constant | `packages/core/src/stats.ts` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| keeps the closed years, not the current one, and publishes them when the sources no longer give them | Main flow | `packages/cli/test/archive.test.ts:51` |
| wins over the sources until a rebuild is asked for, and a rebuild that loses data needs --force | A3, RN-037 | `packages/cli/test/archive.test.ts:63` |
| a wrong key stops the build and overwrites nothing | A1 | `packages/cli/test/archive.test.ts:181` |
| a new master key with the previous one encrypts everything again | A2 | `packages/cli/test/archive.test.ts:205` |
| does not publish who was taken out of “people”, says how many without naming them, and --forget deletes them | A5 | `packages/cli/test/archive.test.ts:99` |
| is one commit with no history, replaced only over the one the build read, and read back by the build | Step 4 | `packages/cli/test/archive.test.ts:322` |
| marks what was computed with something unread, and replaces it when a later build reads no less | A7 | `packages/cli/test/archive.test.ts:121` |
| a source added after archiving does not change the closed years, and says they differ | Step 3, RN-037 | `packages/cli/test/archive.test.ts:144` |
