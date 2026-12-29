---
id: UC-001
name: signIn
title: Iniciar sesión
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-001 Iniciar sesión — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/signIn/README.md) | [Análisis](../../../analysis/use-cases/signIn/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/signIn/README.md) | [Pruebas](../../../implementation/use-cases/signIn/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/signIn/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| App | vista | `packages/web/src/App.tsx:43` |
| Login | vista | `packages/web/src/views/Login.tsx:21` |
| prepareSignIn | servicio | `packages/web/src/auth/oauth.ts:60` |
| completeSignIn | servicio | `packages/web/src/auth/oauth.ts:108` |
| resolveRoles | servicio | `packages/web/src/auth/roles.ts:31` |
| saveSession, loadSession | servicio | `packages/web/src/auth/session.ts:64` |
| visibleProviders | servicio | `packages/web/src/auth/providers.ts:26` |
| releaseToken, revokeToken | servicio | `packages/web/src/auth/tokens.ts:13` |
| githubRevoke (`POST /github/revoke`) | punto de acceso | `auth/worker/src/index.ts:180` |
| githubToken (`POST /github/token`) | punto de acceso | `auth/worker/src/index.ts:115` |

## Secuencia

![Inicio de sesión con GitHub](./sequence.svg)

![Inicio de sesión con GitLab](./sequence-gitlab.svg)

![Inicio de sesión con Gitea, Forgejo, Codeberg, Bitbucket Cloud o Azure DevOps](./sequence-platforms.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| prepareSignIn | Proveedores, destino, ámbito, dirección de retorno | Dirección del proveedor | Proveedor no configurado |
| completeSignIn | code, state | Sesión, o un fallo: denied, state, exchange, profile, network, config | Los fallos indicados |
| `POST /github/token` | `code`, `redirect_uri`, `code_verifier` | `access_token`, `scope` | 400, 403, 429, 501, 502 |
| `POST /github/revoke` | `token` | `{ revoked }` | 400, 401, 403, 429, 501, 502 |

## Datos que toca

| Dato | Operación |
| --- | --- |
| Sesión (almacenamiento de sesión de la pestaña) | Crear, leer, borrar |
| Clave personal (IndexedDB, no extraíble) | Crear, leer, borrar |
| Inicio de sesión en curso (state, verificador) | Crear, leer una vez, borrar |
| `data/config.json` | Leer |
