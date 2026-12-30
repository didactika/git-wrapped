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
| finds the row of the account by its accounts, never by name | Step 1 | `packages/web/test/auth.test.ts:116` |
| Loads only the year asked for | Step 1 | `packages/web/test/years.test.ts:19` |
| Tells a site without a first year from one with it | A6 | `packages/web/test/years.test.ts:64` |
| Every card has a detail and no row leads nowhere | A8 | `packages/web/test/summary-views.test.ts:20` |
| omite lo que no tiene datos (sin módulos ni CI) | RN-003 | `packages/core/test/core.test.ts:56` |
| cada pantalla ofrece solo detalles que existen y cada fila lleva a una vista real | Step 5 | `packages/web/test/detail.test.ts:81` |
| día: cifras reales del calendario y sin vista para un día vacío | Step 5 | `packages/web/test/detail.test.ts:112` |
| asigna un arquetipo y evalúa insignias | RN-005 | `packages/core/test/core.test.ts:77` |
| toda pantalla interactiva explica cómo y tiene su pista traducida | Step 5 | `packages/web/test/detail.test.ts:94` |
