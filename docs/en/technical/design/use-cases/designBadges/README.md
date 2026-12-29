---
id: UC-016
name: designBadges
title: Design badges and archetypes
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-016 Design badges and archetypes — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/designBadges/README.md) | [Analysis](../../../analysis/use-cases/designBadges/README.md) | **Design** | [Implementation](../../../implementation/use-cases/designBadges/README.md) | [Tests](../../../implementation/use-cases/designBadges/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/designBadges/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| Studio | view | `packages/web/src/views/admin/Studio.tsx:23` |
| RuleEditor | view | `packages/web/src/views/admin/Studio.tsx:136` |
| validateRule | service | `packages/web/src/admin/rules.ts:77` |
| previewBadge | service | `packages/web/src/admin/rules.ts:95` |
| previewArchetype | service | `packages/web/src/admin/rules.ts:133` |
| importRules | service | `packages/web/src/admin/rules.ts:120` |
| evalCond, autoRarity | core | `packages/core/src/rules.ts:93` |

## Sequence

![Design badges and archetypes](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| validateRule | Rule being edited, identifiers taken | Problems by field | — |
| previewBadge | Badge being edited, statistics of the people | Who earns it, who lacks data, rarity | — |
| importRules | Text of a rules file | Rules with their problems | Not a valid rules file |

## Data touched

| Data | Operation |
| --- | --- |
| `data/index.json` and the files of the people | Read (preview) |
| Rules file | Change recorded until it is applied |
