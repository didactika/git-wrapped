---
id: UC-002
name: viewMyWrapped
title: View my Wrapped
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-002 View my Wrapped — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/viewMyWrapped/README.md) | [Analysis](../../../analysis/use-cases/viewMyWrapped/README.md) | [Design](../../../design/use-cases/viewMyWrapped/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/viewMyWrapped/README.md#tests) |

Design: [README](../../../design/use-cases/viewMyWrapped/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| PersonHome | view | `packages/web/src/views/PersonHome.tsx:20` |
| Welcome | view | `packages/web/src/views/home/Welcome.tsx:7` |
| YearSelect | selector | `packages/web/src/ui/YearSelect.tsx:5` |
| WrappedView | view | `packages/web/src/views/WrappedView.tsx:15` |
| loadPerson | service | `packages/web/src/data.ts:26` |
| findRow | service | `packages/web/src/auth/roles.ts:42` |
| mountStory | player | `packages/web/src/story/engine.ts:20` |
| SLIDE_DEFS | screens | `packages/web/src/story/slides.ts:122` |
| availableSlides | rule | `packages/core/src/bundle.ts:38` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| finds the row of the account by its accounts, never by name | Step 1 | `packages/web/test/auth.test.ts:132` |
| loads the one asked for, and no other | Step 1 | `packages/web/test/years.test.ts:19` |
| tells a site that has not opened its first year from one that has | A6 | `packages/web/test/years.test.ts:64` |
| has a view for every card, and no row of it leads nowhere | A8 | `packages/web/test/summary-views.test.ts:20` |
| omits what has no data (no modules or CI) | RN-003 | `packages/core/test/core.test.ts:56` |
| each screen offers only details that exist and each row leads to a real view | Step 5 | `packages/web/test/detail.test.ts:81` |
| day: real figures of the calendar and no view for an empty day | Step 5 | `packages/web/test/detail.test.ts:112` |
| assigns an archetype and evaluates badges | RN-005 | `packages/core/test/core.test.ts:77` |
| every interactive screen explains how and has its hint translated | Step 5 | `packages/web/test/detail.test.ts:94` |
