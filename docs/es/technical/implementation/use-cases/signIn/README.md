---
id: UC-001
name: signIn
title: Iniciar sesión
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-001 Iniciar sesión — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/signIn/README.md) | [Análisis](../../../analysis/use-cases/signIn/README.md) | [Diseño](../../../design/use-cases/signIn/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/signIn/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/signIn/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| App (routing and callback) | vista | `packages/web/src/App.tsx:32` |
| Login | vista | `packages/web/src/views/Login.tsx:21` |
| prepareSignIn | servicio | `packages/web/src/auth/oauth.ts:59` |
| completeSignIn | servicio | `packages/web/src/auth/oauth.ts:103` |
| parseCallback | servicio | `packages/web/src/auth/oauth.ts:49` |
| resolveRoles, isAdmin | servicio | `packages/web/src/auth/roles.ts:21` |
| session store | servicio | `packages/web/src/auth/session.ts:50` |
| githubToken | punto de acceso | `auth/worker/src/index.ts:107` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| guarda el state en sessionStorage y rechaza uno distinto | A4 | `packages/web/test/auth.test.ts:43` |
| intercambia el código mediante el proxy y lee el perfil (GitHub) | Flujo principal, GitHub | `packages/web/test/auth.test.ts:50` |
| usa PKCE sin secreto con GitLab | Flujo principal, GitLab | `packages/web/test/auth.test.ts:61` |
| explica un rechazo y un intercambio fallido | A3, A5 | `packages/web/test/auth.test.ts:72` |
| vive en el almacén dado, caduca y se borra | A7, RN-012 | `packages/web/test/auth.test.ts:86` |
| da persona y administración juntas cuando ambas aplican, y la demostración exactamente una | A2, RN-013 | `packages/web/test/auth.test.ts:105` |
| lee las rutas de la aplicación | A1, A2, A7 | `packages/web/test/route.test.ts:5` |
| intercambia el código y devuelve solo el token y el alcance | Servicio, flujo principal | `auth/worker/test/index.test.ts:233` |
