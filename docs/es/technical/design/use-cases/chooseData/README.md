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
| DataTab | vista | `packages/web/src/views/admin/DataTab.tsx:24` |
| StudioTab | vista | `packages/web/src/views/admin/StudioTab.tsx:17` |
| ConfigSchema | esquema | `packages/core/src/config.ts:109` |
| evalCond, autoRarity | núcleo | `packages/core/src/rules.ts:65` |
| METRICS | núcleo | `packages/core/src/rules.ts:18` |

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
