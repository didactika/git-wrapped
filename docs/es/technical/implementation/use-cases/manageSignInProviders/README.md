---
id: UC-007
name: manageSignInProviders
title: Administrar los proveedores de acceso
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-007 Administrar los proveedores de acceso — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/manageSignInProviders/README.md) | [Análisis](../../../analysis/use-cases/manageSignInProviders/README.md) | [Diseño](../../../design/use-cases/manageSignInProviders/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/manageSignInProviders/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/manageSignInProviders/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| SignInPage | vista | `packages/web/src/views/admin/SignInPage.tsx:38` |
| validateDrafts | servicio | `packages/web/src/auth/draft.ts:21` |
| authPatch | servicio | `packages/web/src/auth/draft.ts:46` |
| visibleProviders | servicio | `packages/web/src/auth/providers.ts:27` |
| AuthSchema | esquema | `packages/core/src/config.ts:105` |
| PLATFORMS | catálogo | `packages/core/src/platforms.ts:245` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| validates fields and duplicates | A1 | `packages/web/test/admin.test.ts:9` |
| lo que escribe el formulario de proveedor de cada plataforma lo acepta el núcleo | Paso 3 | `packages/web/test/adminplatforms.test.ts:119` |
| writes the auth section in snake case, with order and no secrets | Paso 5 | `packages/web/test/admin.test.ts:17` |
| reads the configuration back into drafts and moves items | Pasos 1 y 2 | `packages/web/test/admin.test.ts:22` |
| reads the older keys and the providers list, in order, hiding what is switched off or incomplete | RN-014 | `packages/web/test/auth.test.ts:122` |
| rechaza valores no válidos con mensajes que nombran el campo | A1 | `packages/core/test/config-auth.test.ts:169` |
