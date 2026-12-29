---
id: UC-018
name: changeYear
title: Move to the new year
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-018 Move to the new year — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/changeYear/README.md) | [Analysis](../../../analysis/use-cases/changeYear/README.md) | [Design](../../../design/use-cases/changeYear/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/changeYear/README.md#tests) |

Design: [README](../../../design/use-cases/changeYear/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| resolvePeriod | core | `packages/core/src/period.ts:31` |
| periodsFor | service | `packages/cli/src/pipeline.ts:170` |
| offeredBundles | core | `packages/core/src/bundle.ts:86` |
| buildLive | service | `packages/web/src/live.ts:9` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| con «01-01», %s en %s es %s | RN-026 | `packages/core/test/core.test.ts:256` |
| un año escrito no cambia con la fecha | A1 | `packages/core/test/core.test.ts:260` |
| valida el día y usa el 1 de febrero si no se dice | RN-026 | `packages/core/test/core.test.ts:265` |
| un año sin nada no se ofrece y el actual es el último con datos | A2 | `packages/core/test/core.test.ts:272` |
