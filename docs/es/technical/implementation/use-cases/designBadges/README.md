---
id: UC-016
name: designBadges
title: Diseñar insignias y arquetipos
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-016 Diseñar insignias y arquetipos — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/designBadges/README.md) | [Análisis](../../../analysis/use-cases/designBadges/README.md) | [Diseño](../../../design/use-cases/designBadges/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/designBadges/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/designBadges/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| Studio | vista | `packages/web/src/views/admin/Studio.tsx:23` |
| RuleEditor | vista | `packages/web/src/views/admin/Studio.tsx:136` |
| validateRule | servicio | `packages/web/src/admin/rules.ts:77` |
| previewBadge | servicio | `packages/web/src/admin/rules.ts:95` |
| previewArchetype | servicio | `packages/web/src/admin/rules.ts:133` |
| importRules | servicio | `packages/web/src/admin/rules.ts:120` |
| evalCond, autoRarity | núcleo | `packages/core/src/rules.ts:93` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| turns conditions into drafts and back, keeping what it cannot show | Paso 1 | `packages/web/test/adminlogic.test.ts:114` |
| validates a rule field by field | A1 | `packages/web/test/adminlogic.test.ts:121` |
| previews who would earn a badge and counts who lacks the data | Paso 2 | `packages/web/test/adminlogic.test.ts:131` |
| reads and imports a rules file | A3 | `packages/web/test/adminlogic.test.ts:140` |
