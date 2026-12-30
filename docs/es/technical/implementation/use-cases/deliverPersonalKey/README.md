---
id: UC-012
name: deliverPersonalKey
title: Entregar mi clave personal
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-012 Entregar mi clave personal — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/deliverPersonalKey/README.md) | [Análisis](../../../analysis/use-cases/deliverPersonalKey/README.md) | [Diseño](../../../design/use-cases/deliverPersonalKey/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/deliverPersonalKey/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/deliverPersonalKey/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| fetchAccess | servicio | `packages/web/src/auth/access.ts:7` |
| handle | punto de acceso | `auth/worker/src/index.ts:482` |
| key | punto de acceso | `auth/worker/src/index.ts:444` |
| providerLogin | punto de acceso | `auth/worker/src/index.ts:383` |
| RateLimiter | punto de acceso | `auth/worker/src/ratelimit.ts:2` |
| server | servidor | `auth/worker/src/server.ts:55` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| returns null for a non member and sends the token only in the header | A1 | `packages/web/test/auth.test.ts:146` |
| refuses a file name that could escape the folder | Paso 5 | `packages/web/test/auth.test.ts:154` |
| GitHub: entrega archivo, clave y rol de la cuenta (login en minúsculas) | Flujo principal | `auth/worker/test/index.test.ts:137` |
| GitHub: un token válido de otra aplicación se rechaza con 401 | A2 | `auth/worker/test/index.test.ts:156` |
| GitLab: solo las instancias de la lista; nunca se llama a otra | A6 | `auth/worker/test/index.test.ts:197` |
| 404 si la cuenta no existe, sin revelar otras entradas | A1 | `auth/worker/test/index.test.ts:234` |
| limita el ritmo por dirección y devuelve 429 con Retry-After | A4 | `auth/worker/test/index.test.ts:339` |
| rechaza orígenes no permitidos y peticiones sin origen, sin llamar al proveedor | A3 | `auth/worker/test/index.test.ts:49` |
| ACCOUNTS ausente o corrupto: 501 y nada se filtra | A5 | `auth/worker/test/index.test.ts:273` |
