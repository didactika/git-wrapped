---
id: UC-012
name: deliverPersonalKey
title: Deliver my personal key
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-012 Deliver my personal key — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/deliverPersonalKey/README.md) | [Analysis](../../../analysis/use-cases/deliverPersonalKey/README.md) | **Design** | [Implementation](../../../implementation/use-cases/deliverPersonalKey/README.md) | [Tests](../../../implementation/use-cases/deliverPersonalKey/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/deliverPersonalKey/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| fetchAccess | service | `packages/web/src/auth/access.ts:7` |
| sealAccess | service | `packages/web/src/auth/keystore.ts:74` |
| handle | endpoint | `auth/worker/src/index.ts:482` |
| key | endpoint | `auth/worker/src/index.ts:444` |
| providerLogin | endpoint | `auth/worker/src/index.ts:383` |
| RateLimiter | endpoint | `auth/worker/src/ratelimit.ts:2` |
| server (container) | server | `auth/worker/src/server.ts:55` |

## Sequence

![Deliver my personal key](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| `POST /key` | `Authorization: Bearer <token>`; body `{ provider, host? }` | `{ file, key, admin }` | 400, 401, 403, 404, 429, 501, 502 |
| fetchAccess | key service address, session | Access, or null when the account is not a member | Any other answer is an error; a file name that could leave the folder is refused |

## Data touched

| Data | Operation |
| --- | --- |
| `ACCOUNTS` (secret of the service) | Read |
| Access in the session | Write |
| Personal key (IndexedDB, non-extractable) | Write |
