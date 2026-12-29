---
id: UC-009
name: syncSite
title: Sincronizar el sitio
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-009 Sincronizar el sitio — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/syncSite/README.md) | [Análisis](../../../analysis/use-cases/syncSite/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/syncSite/README.md) | [Pruebas](../../../implementation/use-cases/syncSite/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/syncSite/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| SyncPage | vista | `packages/web/src/views/admin/SyncPage.tsx:19` |
| dispatchWorkflow | servicio | `packages/web/src/sync.ts:23` |
| repoInfo | compilación | `packages/cli/src/repoinfo.ts:2` |

## Secuencia

![Sincronizar el sitio](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| dispatchWorkflow | repositorio `propietario/nombre`, archivo del flujo, token | `{ ok, ref }` o `{ ok: false, reason }` | unauthorized, forbidden, notfound, invalid, network, other |

## Datos que toca

| Dato | Operación |
| --- | --- |
| Ejecución del flujo de trabajo (en GitHub) | Crear |
