---
id: UC-006
name: chooseData
title: Elegir los datos
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Elegir los datos — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/chooseData/README.md) | [Análisis](../../../analysis/use-cases/chooseData/README.md) | [Diseño](../../../design/use-cases/chooseData/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/chooseData/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/chooseData/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| DataPage | vista | `packages/web/src/views/admin/DataPage.tsx:33` |
| ConfigSchema | esquema | `packages/core/src/config.ts:154` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| lee YAML y aplica valores por defecto | Paso 1 | `packages/core/test/core.test.ts:175` |
| rechaza una configuración inválida | A1 | `packages/core/test/core.test.ts:181` |
