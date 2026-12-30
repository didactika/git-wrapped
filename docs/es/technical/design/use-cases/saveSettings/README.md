---
id: UC-022
name: saveSettings
title: Guardar los ajustes
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-022 Guardar los ajustes: realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/saveSettings/README.md) | [Análisis](../../../analysis/use-cases/saveSettings/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/saveSettings/README.md) | [Pruebas](../../../implementation/use-cases/saveSettings/README.md#pruebas) |

## Elementos

| Elemento de diseño | Tipo | Código |
| --- | --- | --- |
| useSaving | hook | `packages/web/src/views/admin/saving.ts:43` |
| History | vista | `packages/web/src/views/admin/History.tsx:11` |
| adminRoute | servicio | `auth/worker/src/admin.ts:78` |
| applySettingsOps | núcleo | `packages/core/src/settings.ts:169` |
| githubStore | almacén | `auth/worker/src/store.ts:54` |

## Secuencia

![Guardar los ajustes](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| `POST /admin/settings` | `version`, `ops`, `confirm` | `version` | `not_admin`, `conflict`, `confirm_required`, `recent_sign_in_required`, `last_admin` |
| `POST /admin/restore` | `id`, `version`, `confirm` | `version` | Los anteriores y `unknown_revision` |

## Datos afectados

| Datos | Operación |
| --- | --- |
| `config/settings.yml`, `config/rules.yml` del almacén | Lectura y escritura |
