---
id: UC-006
name: chooseData
title: Elegir los datos
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Elegir los datos — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/chooseData/README.md) | [Análisis](../../../analysis/use-cases/chooseData/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/chooseData/README.md) | [Pruebas](../../../implementation/use-cases/chooseData/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/chooseData/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| DataPage | vista | `packages/web/src/views/admin/DataPage.tsx:30` |
| SourceEditor | vista | `packages/web/src/views/admin/SourceEditor.tsx:15` |
| sourceErrors, cleanSource | servicio | `packages/web/src/admin/sources.ts:42` |
| PLATFORMS | catálogo | `packages/core/src/platforms.ts:245` |
| ConfigSchema | esquema | `packages/core/src/config.ts:154` |

## Secuencia

![Elegir los datos](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| ConfigSchema.safeParse | El cambio con un título | Éxito, o el problema con el nombre del campo | Opciones no válidas |
