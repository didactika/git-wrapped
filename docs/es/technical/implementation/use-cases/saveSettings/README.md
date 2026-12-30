---
id: UC-022
name: saveSettings
title: Guardar los ajustes
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-022 Guardar los ajustes: implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/saveSettings/README.md) | [Análisis](../../../analysis/use-cases/saveSettings/README.md) | [Diseño](../../../design/use-cases/saveSettings/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/saveSettings/README.md#pruebas) |

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| useSaving | hook | `packages/web/src/views/admin/saving.ts:43` |
| adminRoute | servicio | `auth/worker/src/admin.ts:78` |
| applySettingsOps | núcleo | `packages/core/src/settings.ts:169` |
| configuredStore | fábrica | `auth/worker/src/stores.ts:12` |
| githubStore | almacén | `auth/worker/src/store.ts:54` |
| revisionStore | almacén | `auth/worker/src/revisions.ts:29` |
| localLog | almacén | `auth/worker/src/store-local.ts:42` |
| settingsDatabase | almacén | `packages/analytics/src/settings-db.ts:28` |
| pullStore | comando | `packages/cli/src/settings-store.ts:108` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| Rechaza una cuenta que no es de administración | A1 | `auth/worker/test/admin.test.ts:91` |
| Un commit sobre la misma versión | Paso 4 | `auth/worker/test/admin.test.ts:139` |
| Un cambio hecho en otro sitio es un conflicto | A4 | `auth/worker/test/admin.test.ts:148` |
| Confirmación e inicio de sesión reciente | A2 | `auth/worker/test/admin.test.ts:193` |
| Un guardado interrumpido conserva los ajustes anteriores | Paso 4 | `auth/worker/test/stores.test.ts:64` |
| Dos almacenes configurados impiden el arranque | Precondiciones | `auth/worker/test/stores.test.ts:92` |
| Un guardado en un almacén propio y la versión sustituida | Paso 4, A4 | `auth/worker/test/stores.test.ts:108` |
| Primeros ajustes y revisión más reciente en una carpeta | `settings pull` | `auth/worker/test/stores.test.ts:151` |
