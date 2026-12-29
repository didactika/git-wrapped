---
id: UC-016
name: designBadges
title: Design badges and archetypes
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-016 Design badges and archetypes — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/designBadges/README.md) | [Analysis](../../../analysis/use-cases/designBadges/README.md) | [Design](../../../design/use-cases/designBadges/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/designBadges/README.md#tests) |

Design: [README](../../../design/use-cases/designBadges/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| Studio | view | `packages/web/src/views/admin/Studio.tsx:23` |
| RuleEditor | view | `packages/web/src/views/admin/Studio.tsx:136` |
| validateRule | service | `packages/web/src/admin/rules.ts:77` |
| previewBadge | service | `packages/web/src/admin/rules.ts:95` |
| previewArchetype | service | `packages/web/src/admin/rules.ts:133` |
| importRules | service | `packages/web/src/admin/rules.ts:120` |
| evalCond, autoRarity | core | `packages/core/src/rules.ts:93` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| turns conditions into drafts and back, keeping what it cannot show | Step 1 | `packages/web/test/adminlogic.test.ts:112` |
| validates a rule field by field | A1 | `packages/web/test/adminlogic.test.ts:119` |
| previews who would earn a badge and counts who lacks the data | Step 2 | `packages/web/test/adminlogic.test.ts:129` |
| reads and imports a rules file | A3 | `packages/web/test/adminlogic.test.ts:138` |
