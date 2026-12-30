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
| githubStore | almacén | `auth/worker/src/store.ts:54` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| Rechaza una cuenta que no es de administración | A1 | `auth/worker/test/admin.test.ts:91` |
| Un commit sobre la misma versión | Paso 4 | `auth/worker/test/admin.test.ts:139` |
| Un cambio hecho en otro sitio es un conflicto | A4 | `auth/worker/test/admin.test.ts:148` |
| Confirmación e inicio de sesión reciente | A2 | `auth/worker/test/admin.test.ts:193` |
