---
id: UC-006
name: chooseData
title: Elegir los datos y diseñar insignias
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Elegir los datos y diseñar insignias — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/chooseData/README.md) | [Análisis](../../../analysis/use-cases/chooseData/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/chooseData/README.md) | [Pruebas](../../../implementation/use-cases/chooseData/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/chooseData/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| DataPage | vista | `packages/web/src/views/admin/DataPage.tsx:30` |
| Studio | vista | `packages/web/src/views/admin/Studio.tsx:23` |
| SourceEditor | vista | `packages/web/src/views/admin/SourceEditor.tsx:15` |
| sourceErrors, cleanSource | servicio | `packages/web/src/admin/sources.ts:42` |
| PLATFORMS | catálogo | `packages/core/src/platforms.ts:245` |
| ConfigSchema | esquema | `packages/core/src/config.ts:154` |
| evalCond, autoRarity | núcleo | `packages/core/src/rules.ts:93` |
| METRICS | núcleo | `packages/core/src/rules.ts:22` |

## Secuencia

![Elegir los datos y diseñar insignias](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| ConfigSchema.safeParse | El cambio con un título | Éxito, o el problema con el nombre del campo | Opciones no válidas |
| evalCond | Condición, estadísticas de una persona | true, false o null (sin datos) | — |

## Datos que toca

| Dato | Operación |
| --- | --- |
| `data/index.json` y los archivos de hasta 40 personas | Leer (vista previa de la insignia) |
