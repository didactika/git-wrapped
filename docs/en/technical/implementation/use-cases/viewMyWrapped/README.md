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
| PersonHome | view | `packages/web/src/views/PersonHome.tsx:16` |
| WrappedView | view | `packages/web/src/views/WrappedView.tsx:19` |
| loadPerson | service | `packages/web/src/data.ts:25` |
| findRow | service | `packages/web/src/auth/roles.ts:28` |
| mountStory | player | `packages/web/src/story/engine.ts:14` |
| SLIDE_DEFS | screens | `packages/web/src/story/slides.ts:121` |
| availableSlides | rule | `packages/core/src/bundle.ts:40` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| finds the row of the account by its accounts, never by name | Step 1 | `packages/web/test/auth.test.ts:112` |
| omite lo que no tiene datos (sin módulos ni CI) | RN-003 | `packages/core/test/core.test.ts:56` |
| cada pantalla ofrece solo detalles que existen y cada fila lleva a una vista real | Step 5 | `packages/web/test/detail.test.ts:72` |
| día: cifras reales del calendario y sin vista para un día vacío | Step 5 | `packages/web/test/detail.test.ts:103` |
| asigna un arquetipo y evalúa insignias | RN-005 | `packages/core/test/core.test.ts:70` |
| toda pantalla interactiva explica cómo y tiene su pista traducida | Step 5 | `packages/web/test/detail.test.ts:85` |
