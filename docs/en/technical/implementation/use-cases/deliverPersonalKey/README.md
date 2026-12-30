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
| fetchAccess | service | `packages/web/src/auth/access.ts:7` |
| handle | endpoint | `auth/worker/src/index.ts:482` |
| key | endpoint | `auth/worker/src/index.ts:444` |
| providerLogin | endpoint | `auth/worker/src/index.ts:383` |
| RateLimiter | endpoint | `auth/worker/src/ratelimit.ts:2` |
| server | server | `auth/worker/src/server.ts:55` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| returns null for a non member and sends the token only in the header | A1 | `packages/web/test/auth.test.ts:162` |
| refuses a file name that could escape the folder | Step 5 | `packages/web/test/auth.test.ts:170` |
| GitHub: hands out the file, key and role of the account (login in lower case) | Main flow | `auth/worker/test/index.test.ts:137` |
| GitHub: a valid token of another application is rejected with 401 | A2 | `auth/worker/test/index.test.ts:156` |
| GitLab: only the instances of the list; no other is ever called | A6 | `auth/worker/test/index.test.ts:197` |
| 404 if the account does not exist, without revealing other entries | A1 | `auth/worker/test/index.test.ts:234` |
| limits the rate per address and returns 429 with Retry-After | A4 | `auth/worker/test/index.test.ts:367` |
| rejects origins that are not allowed and requests without origin, without calling the provider | A3 | `auth/worker/test/index.test.ts:49` |
| ACCOUNTS missing or corrupt: 501 and nothing leaks | A5 | `auth/worker/test/index.test.ts:273` |
