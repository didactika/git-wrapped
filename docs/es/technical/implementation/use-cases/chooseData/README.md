---
id: UC-006
name: chooseData
title: Elegir los datos y diseñar insignias
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Elegir los datos y diseñar insignias — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/chooseData/README.md) | [Análisis](../../../analysis/use-cases/chooseData/README.md) | [Diseño](../../../design/use-cases/chooseData/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/chooseData/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/chooseData/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| DataTab | vista | `packages/web/src/views/admin/DataTab.tsx:24` |
| StudioTab | vista | `packages/web/src/views/admin/StudioTab.tsx:17` |
| ConfigSchema | esquema | `packages/core/src/config.ts:109` |
| autoRarity | núcleo | `packages/core/src/rules.ts:172` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| lee YAML y aplica valores por defecto | Paso 1 | `packages/core/test/core.test.ts:171` |
| rechaza una configuración inválida | A1 | `packages/core/test/core.test.ts:177` |
| las condiciones desconocidas se ignoran | RN-004 | `packages/core/test/core.test.ts:76` |
| rareza automática | Paso 2 | `packages/core/test/core.test.ts:81` |
