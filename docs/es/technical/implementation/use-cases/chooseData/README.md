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
| DataPage | vista | `packages/web/src/views/admin/DataPage.tsx:30` |
| Studio | vista | `packages/web/src/views/admin/Studio.tsx:23` |
| SourceEditor | vista | `packages/web/src/views/admin/SourceEditor.tsx:15` |
| sourceErrors | servicio | `packages/web/src/admin/sources.ts:42` |
| PLATFORMS | catálogo | `packages/core/src/platforms.ts:245` |
| ConfigSchema | esquema | `packages/core/src/config.ts:145` |
| autoRarity | núcleo | `packages/core/src/rules.ts:199` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| lee YAML y aplica valores por defecto | Paso 1 | `packages/core/test/core.test.ts:171` |
| lo que escribe el formulario de fuente de cada plataforma lo acepta el núcleo | Paso 1 | `packages/web/test/adminplatforms.test.ts:86` |
| rechaza una configuración inválida | A1 | `packages/core/test/core.test.ts:177` |
| las condiciones desconocidas se ignoran | RN-004 | `packages/core/test/core.test.ts:76` |
| rareza automática | Paso 2 | `packages/core/test/core.test.ts:81` |
