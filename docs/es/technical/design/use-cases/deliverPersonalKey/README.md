---
id: UC-012
name: deliverPersonalKey
title: Entregar mi clave personal
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-012 Entregar mi clave personal — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/deliverPersonalKey/README.md) | [Análisis](../../../analysis/use-cases/deliverPersonalKey/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/deliverPersonalKey/README.md) | [Pruebas](../../../implementation/use-cases/deliverPersonalKey/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/deliverPersonalKey/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| fetchAccess | servicio | `packages/web/src/auth/access.ts:7` |
| sealAccess | servicio | `packages/web/src/auth/keystore.ts:74` |
| handle | punto de acceso | `auth/worker/src/index.ts:482` |
| key | punto de acceso | `auth/worker/src/index.ts:444` |
| providerLogin | punto de acceso | `auth/worker/src/index.ts:383` |
| RateLimiter | punto de acceso | `auth/worker/src/ratelimit.ts:2` |
| server (container) | servidor | `auth/worker/src/server.ts:55` |

## Secuencia

![Entregar mi clave personal](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| `POST /key` | `Authorization: Bearer <token>`; cuerpo `{ provider, host? }` | `{ file, key, admin }` | 400, 401, 403, 404, 429, 501, 502 |
| fetchAccess | dirección del servicio de claves, sesión | Acceso, o null cuando la cuenta no es miembro | Cualquier otra respuesta es un error; se rechaza un nombre de archivo que pueda salir de la carpeta |

## Datos que toca

| Dato | Operación |
| --- | --- |
| `ACCOUNTS` (secreto del servicio) | Leer |
| Acceso en la sesión | Escribir |
| Clave personal (IndexedDB, no extraíble) | Escribir |
