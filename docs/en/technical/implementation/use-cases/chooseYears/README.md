---
id: UC-019
name: chooseYears
title: Choose the published years
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-019 Choose the published years — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/chooseYears/README.md) | [Analysis](../../../analysis/use-cases/chooseYears/README.md) | [Design](../../../design/use-cases/chooseYears/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/chooseYears/README.md#tests) |

Design: [README](../../../design/use-cases/chooseYears/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| YearsPage | view | `packages/web/src/views/admin/YearsPage.tsx:16` |
| stateOf, setYear, setMode, hideAll | service | `packages/web/src/admin/years.ts:22` |
| yearAvailable | rule | `packages/core/src/years.ts:29` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| tells apart published, scheduled, closed and hidden | Step 1 | `packages/web/test/admin-years.test.ts:18` |
| publishes and withdraws one year under each rule without contradictions | Step 2 | `packages/web/test/admin-years.test.ts:23` |
| cannot publish a year the rule does not reach | A2 | `packages/web/test/admin-years.test.ts:37` |
