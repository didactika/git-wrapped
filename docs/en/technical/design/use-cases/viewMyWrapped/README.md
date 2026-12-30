---
id: UC-002
name: viewMyWrapped
title: View my Wrapped
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-002 View my Wrapped — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/viewMyWrapped/README.md) | [Analysis](../../../analysis/use-cases/viewMyWrapped/README.md) | **Design** | [Implementation](../../../implementation/use-cases/viewMyWrapped/README.md) | [Tests](../../../implementation/use-cases/viewMyWrapped/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/viewMyWrapped/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| PersonHome | view | `packages/web/src/views/PersonHome.tsx:20` |
| Welcome | view | `packages/web/src/views/home/Welcome.tsx:7` |
| YearSelect | selector | `packages/web/src/ui/YearSelect.tsx:5` |
| WrappedBanner | view | `packages/web/src/views/home/WrappedBanner.tsx:9` |
| SummaryCards | view | `packages/web/src/views/home/SummaryCards.tsx:26` |
| WrappedView | view | `packages/web/src/views/WrappedView.tsx:15` |
| loadPerson | service | `packages/web/src/data.ts:26` |
| mountStory | player | `packages/web/src/story/engine.ts:20` |
| openDetail | player | `packages/web/src/story/detail.ts:36` |
| soundtrack | service | `packages/web/src/audio/soundtrack.ts:115` |

## Sequence

![View my Wrapped](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| loadPerson | Public configuration, session | PersonFile, or none, denied, error | The three reasons |
| mountStory | Container, bundle, texts, start screen | A handle with `destroy` | — |

## Data touched

| Data | Operation |
| --- | --- |
| `data/index.json`, `data/people/*` | Read |
