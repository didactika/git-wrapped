---
id: UC-012
name: deliverPersonalKey
title: Deliver my personal key
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-012 Deliver my personal key — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/deliverPersonalKey/README.md) | [Analysis](../../../analysis/use-cases/deliverPersonalKey/README.md) | [Design](../../../design/use-cases/deliverPersonalKey/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/deliverPersonalKey/README.md#tests) |

Design: [README](../../../design/use-cases/deliverPersonalKey/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| fetchAccess | service | `packages/web/src/auth/access.ts:4` |
| handle | endpoint | `auth/worker/src/index.ts:407` |
| key | endpoint | `auth/worker/src/index.ts:372` |
| providerLogin | endpoint | `auth/worker/src/index.ts:320` |
| RateLimiter | endpoint | `auth/worker/src/ratelimit.ts:2` |
| server | server | `auth/worker/src/server.ts:7` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| returns null for a non member and sends the token only in the header | A1 | `packages/web/test/auth.test.ts:142` |
| refuses a file name that could escape the folder | Step 5 | `packages/web/test/auth.test.ts:150` |
| GitHub: entrega archivo, clave y rol de la cuenta (login en minúsculas) | Main flow | `auth/worker/test/index.test.ts:294` |
| GitHub: un token válido de otra aplicación se rechaza con 401 | A2 | `auth/worker/test/index.test.ts:307` |
| GitLab: solo las instancias de la lista; nunca se llama a otra | A6 | `auth/worker/test/index.test.ts:348` |
| 404 si la cuenta no existe, sin revelar otras entradas | A1 | `auth/worker/test/index.test.ts:358` |
| limita el ritmo por dirección y devuelve 429 con Retry-After | A4 | `auth/worker/test/index.test.ts:426` |
| rechaza orígenes no permitidos y peticiones sin origen, sin llamar al proveedor | A3 | `auth/worker/test/index.test.ts:210` |
| ACCOUNTS ausente o corrupto: 501 y nada se filtra | A5 | `auth/worker/test/index.test.ts:397` |
