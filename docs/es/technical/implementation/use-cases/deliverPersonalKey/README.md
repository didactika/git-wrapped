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
| fetchAccess | servicio | `packages/web/src/auth/access.ts:4` |
| handle | punto de acceso | `auth/worker/src/index.ts:438` |
| key | punto de acceso | `auth/worker/src/index.ts:403` |
| providerLogin | punto de acceso | `auth/worker/src/index.ts:345` |
| RateLimiter | punto de acceso | `auth/worker/src/ratelimit.ts:2` |
| server | servidor | `auth/worker/src/server.ts:7` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| returns null for a non member and sends the token only in the header | A1 | `packages/web/test/auth.test.ts:142` |
| refuses a file name that could escape the folder | Paso 5 | `packages/web/test/auth.test.ts:150` |
| GitHub: entrega archivo, clave y rol de la cuenta (login en minúsculas) | Flujo principal | `auth/worker/test/index.test.ts:294` |
| GitHub: un token válido de otra aplicación se rechaza con 401 | A2 | `auth/worker/test/index.test.ts:307` |
| GitLab: solo las instancias de la lista; nunca se llama a otra | A6 | `auth/worker/test/index.test.ts:348` |
| 404 si la cuenta no existe, sin revelar otras entradas | A1 | `auth/worker/test/index.test.ts:358` |
| limita el ritmo por dirección y devuelve 429 con Retry-After | A4 | `auth/worker/test/index.test.ts:426` |
| rechaza orígenes no permitidos y peticiones sin origen, sin llamar al proveedor | A3 | `auth/worker/test/index.test.ts:210` |
| ACCOUNTS ausente o corrupto: 501 y nada se filtra | A5 | `auth/worker/test/index.test.ts:397` |
