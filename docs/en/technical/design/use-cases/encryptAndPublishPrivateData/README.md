---
id: UC-011
name: encryptAndPublishPrivateData
title: Encrypt and publish private data
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-011 Encrypt and publish private data — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/encryptAndPublishPrivateData/README.md) | [Analysis](../../../analysis/use-cases/encryptAndPublishPrivateData/README.md) | **Design** | [Implementation](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md) | [Tests](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/encryptAndPublishPrivateData/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| masterKey | pipeline | `packages/cli/src/pipeline.ts:277` |
| writeSite (encrypt branch) | pipeline | `packages/cli/src/pipeline.ts:347` |
| deriveKey, encryptJSON | core | `packages/core/src/crypto.ts:56` |
| assertKey | core | `packages/core/src/crypto.ts:41` |
| identify | build | `packages/cli/src/identity.ts:82` |
| workerAccounts | build | `packages/cli/src/auth.ts:120` |
| assertNoSecrets | security | `packages/cli/src/harden.ts:225` |

## Sequence

![Encrypt and publish private data](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| deriveKey | master secret, identifier | Key of 256 bits in base64url | Empty identifier, short or bad master |
| encryptJSON / decryptJSON | value, key, file name / blob, key, file name | base64url (format, IV, ciphertext, tag) / value | Always the same message on failure |

## Data touched

| Data | Operation |
| --- | --- |
| `data/people/<file>.enc` (one per person, one per published year and, for an administrator, one per hidden year as preview) | Create |
| `keys.json`, `worker-accounts.json` (outside the site) | Create |
