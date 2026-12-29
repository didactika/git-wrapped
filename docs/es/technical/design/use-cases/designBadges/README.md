---
id: UC-016
name: designBadges
title: Diseñar insignias y arquetipos
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-016 Diseñar insignias y arquetipos — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/designBadges/README.md) | [Análisis](../../../analysis/use-cases/designBadges/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/designBadges/README.md) | [Pruebas](../../../implementation/use-cases/designBadges/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/designBadges/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| Studio | vista | `packages/web/src/views/admin/Studio.tsx:23` |
| RuleEditor | vista | `packages/web/src/views/admin/Studio.tsx:136` |
| validateRule | servicio | `packages/web/src/admin/rules.ts:77` |
| previewBadge | servicio | `packages/web/src/admin/rules.ts:95` |
| previewArchetype | servicio | `packages/web/src/admin/rules.ts:133` |
| importRules | servicio | `packages/web/src/admin/rules.ts:120` |
| evalCond, autoRarity | núcleo | `packages/core/src/rules.ts:93` |

## Secuencia

![Diseñar insignias y arquetipos](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| validateRule | Regla en edición, identificadores usados | Problemas por campo | — |
| previewBadge | Insignia en edición, cifras de las personas | Quién la obtiene, a quién le faltan datos, rareza | — |
| importRules | Texto de un archivo de reglas | Reglas con sus problemas | No es un archivo de reglas válido |

## Datos que toca

| Dato | Operación |
| --- | --- |
| `data/index.json` y los archivos de las personas | Lectura (vista previa) |
| Archivo de reglas | Cambio registrado hasta que se aplica |
