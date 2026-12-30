---
id: UC-009
name: syncSite
title: Sincronizar el sitio
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-009 Sincronizar el sitio — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/syncSite/README.md) | [Análisis](../../../analysis/use-cases/syncSite/README.md) | [Diseño](../../../design/use-cases/syncSite/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/syncSite/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/syncSite/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| SyncPage | vista | `packages/web/src/views/admin/SyncPage.tsx:19` |
| dispatchWorkflow | servicio | `packages/web/src/sync.ts:23` |
| validRepository | servicio | `packages/web/src/sync.ts:6` |
| repoInfo | compilación | `packages/cli/src/repoinfo.ts:2` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| pide la rama por defecto y lanza el flujo sobre ella | Paso 2 | `packages/web/test/sync.test.ts:18` |
| envía el token solo en la cabecera Authorization y nunca en la dirección ni en el cuerpo | Paso 2 | `packages/web/test/sync.test.ts:26` |
| traduce los errores de GitHub a motivos que la web explica | A5 | `packages/web/test/sync.test.ts:36` |
| avisa si no hay red y no deja pasar un repositorio que no es propietario/nombre | A3, A5 | `packages/web/test/sync.test.ts:50` |
| escribe el repositorio y el flujo en config.json para el botón «Sincronizar ahora» | Precondición | `packages/cli/test/pipeline.test.ts:200` |
