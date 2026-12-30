---
id: UC-011
name: encryptAndPublishPrivateData
title: Encrypt and publish private data
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-011 Encrypt and publish private data — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/encryptAndPublishPrivateData/README.md) | [Analysis](../../../analysis/use-cases/encryptAndPublishPrivateData/README.md) | [Design](../../../design/use-cases/encryptAndPublishPrivateData/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md#tests) |

Design: [README](../../../design/use-cases/encryptAndPublishPrivateData/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| masterKey | pipeline | `packages/cli/src/pipeline.ts:277` |
| writeSite | pipeline | `packages/cli/src/pipeline.ts:308` |
| deriveKey | core | `packages/core/src/crypto.ts:56` |
| encryptJSON | core | `packages/core/src/crypto.ts:69` |
| decryptJSON | core | `packages/core/src/crypto.ts:79` |
| workerAccounts, workerKey | build | `packages/cli/src/auth.ts:120` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| encrypts the data per person and does not publish names | Main flow | `packages/cli/test/pipeline.test.ts:57` |
| in encrypted mode, neither the master key nor the personal ones show in the output | Step 6 | `packages/cli/test/harden.test.ts:194` |
| a short or malformed master key is rejected without showing it | A1 | `packages/cli/test/harden.test.ts:176` |
| rejects an altered tag, an altered IV and an altered ciphertext | RN-009 | `packages/core/test/security.test.ts:13` |
| does not reuse the IV: two identical encryptions with the same key differ and carry different IVs | RN-009 | `packages/core/test/security.test.ts:35` |
| the key of one person does not open the file of another | RN-009 | `packages/core/test/security.test.ts:64` |
| an encrypted instance writes worker-accounts.json next to the keys and does not publish it | Step 5 | `packages/cli/test/auth.test.ts:97` |
| without --keys-out no accounts file is written | A3 | `packages/cli/test/auth.test.ts:120` |
| the keys file holds only the people, never the master key | Step 5 | `packages/cli/test/auth.test.ts:246` |
| only their owner can read the key files | Step 5 | `packages/cli/test/auth.test.ts:252` |
| config.json does not publish who administers | Step 4 | `packages/cli/test/auth.test.ts:271` |
| warns if there are administrators and no key service | Step 4 | `packages/cli/test/auth.test.ts:277` |
| gets in the key service an entry with the role only | Step 5 | `packages/cli/test/auth.test.ts:287` |
