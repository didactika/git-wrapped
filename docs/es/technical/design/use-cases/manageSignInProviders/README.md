---
id: UC-007
name: manageSignInProviders
title: Administrar los proveedores de acceso
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-007 Administrar los proveedores de acceso — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/manageSignInProviders/README.md) | [Análisis](../../../analysis/use-cases/manageSignInProviders/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/manageSignInProviders/README.md) | [Pruebas](../../../implementation/use-cases/manageSignInProviders/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/manageSignInProviders/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| SignInPage | vista | `packages/web/src/views/admin/SignInPage.tsx:38` |
| draftsFrom, validateDrafts, authPatch, move | servicio | `packages/web/src/auth/draft.ts:21` |
| visibleProviders | servicio | `packages/web/src/auth/providers.ts:27` |
| AuthSchema | esquema | `packages/core/src/config.ts:112` |
| PLATFORMS | catálogo | `packages/core/src/platforms.ts:245` |

## Secuencia

![Administrar los proveedores de acceso](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| validateDrafts | Lista de entradas de proveedor | Errores por campo: required, host, url, long, duplicate | — |
| authPatch | Entradas de proveedor, dirección del servicio de claves | Sección `auth` en snake case, con orden y sin secretos | — |

## Datos que toca

| Dato | Operación |
| --- | --- |
| `data/config.json` (`auth`) | Leer |
