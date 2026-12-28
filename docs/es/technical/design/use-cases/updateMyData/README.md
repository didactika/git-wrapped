---
id: UC-004
name: updateMyData
title: Actualizar mis datos
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-004 Actualizar mis datos — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/updateMyData/README.md) | [Análisis](../../../analysis/use-cases/updateMyData/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/updateMyData/README.md) | [Pruebas](../../../implementation/use-cases/updateMyData/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/updateMyData/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| UpdateCard | vista | `packages/web/src/views/home/UpdateCard.tsx:12` |
| buildLive | servicio | `packages/web/src/live.ts:6` |
| collectViewer | recolector | `packages/collect/src/github.ts:201` |
| buildBundle | núcleo | `packages/core/src/bundle.ts:74` |
| hasScope, isAppToken | servicio | `packages/web/src/auth/session.ts:73` |

## Secuencia

![Actualizar mis datos](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| buildLive | Token de GitHub, organizaciones, función de avance | PersonFile con un Wrapped por año | Errores de red y HTTP; 401 y 403 se distinguen |

## Datos que toca

| Dato | Operación |
| --- | --- |
| PersonFile en memoria (`setLive`) | Sustituir |
| API de GitHub (datos de la persona) | Leer |
