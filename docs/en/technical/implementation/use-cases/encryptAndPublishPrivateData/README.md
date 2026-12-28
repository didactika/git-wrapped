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
| masterKey | pipeline | `packages/cli/src/pipeline.ts:131` |
| writeSite | pipeline | `packages/cli/src/pipeline.ts:156` |
| deriveKey | core | `packages/core/src/crypto.ts:53` |
| encryptJSON | core | `packages/core/src/crypto.ts:60` |
| decryptJSON | core | `packages/core/src/crypto.ts:70` |
| workerAccounts, workerKey | build | `packages/cli/src/auth.ts:44` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| cifra los datos por persona y no publica nombres | Main flow | `packages/cli/test/pipeline.test.ts:61` |
| en modo cifrado, ni la clave maestra ni las personales aparecen en la salida | Step 6 | `packages/cli/test/harden.test.ts:179` |
| una clave maestra corta o mal formada se rechaza sin mostrarla | A1 | `packages/cli/test/harden.test.ts:161` |
| rechaza una etiqueta alterada, un IV alterado y un texto cifrado alterado | RN-009 | `packages/core/test/security.test.ts:13` |
| no reutiliza el IV: dos cifrados idénticos con la misma clave difieren y llevan IV distinto | RN-009 | `packages/core/test/security.test.ts:35` |
| la clave de una persona no abre el archivo de otra | RN-009 | `packages/core/test/security.test.ts:63` |
| una instancia cifrada escribe worker-accounts.json junto a las claves y no lo publica | Step 5 | `packages/cli/test/auth.test.ts:91` |
| sin --keys-out no se escribe ningún archivo de cuentas | A3 | `packages/cli/test/auth.test.ts:108` |
