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
| masterKey | pipeline | `packages/cli/src/pipeline.ts:274` |
| writeSite (encrypt branch) | pipeline | `packages/cli/src/pipeline.ts:327` |
| deriveKey, encryptJSON | core | `packages/core/src/crypto.ts:53` |
| assertKey | core | `packages/core/src/crypto.ts:39` |
| workerAccounts | build | `packages/cli/src/auth.ts:71` |
| assertNoSecrets | security | `packages/cli/src/harden.ts:225` |

## Sequence

![Encrypt and publish private data](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| deriveKey | master secret, identifier | Key of 256 bits in base64url | Empty identifier, short or bad master |
| encryptJSON / decryptJSON | value, key / blob, key | base64url (IV, ciphertext, tag) / value | Always the same message on failure |

## Data touched

| Data | Operation |
| --- | --- |
| `data/people/<file>.enc` | Create |
| `keys.json`, `worker-accounts.json` (outside the site) | Create |
