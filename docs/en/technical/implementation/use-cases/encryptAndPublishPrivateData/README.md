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
| masterKey | pipeline | `packages/cli/src/pipeline.ts:266` |
| writeSite | pipeline | `packages/cli/src/pipeline.ts:297` |
| deriveKey | core | `packages/core/src/crypto.ts:56` |
| encryptJSON | core | `packages/core/src/crypto.ts:69` |
| decryptJSON | core | `packages/core/src/crypto.ts:79` |
| workerAccounts, workerKey | build | `packages/cli/src/auth.ts:110` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| cifra los datos por persona y no publica nombres | Main flow | `packages/cli/test/pipeline.test.ts:55` |
| en modo cifrado, ni la clave maestra ni las personales aparecen en la salida | Step 6 | `packages/cli/test/harden.test.ts:194` |
| una clave maestra corta o mal formada se rechaza sin mostrarla | A1 | `packages/cli/test/harden.test.ts:176` |
| rechaza una etiqueta alterada, un IV alterado y un texto cifrado alterado | RN-009 | `packages/core/test/security.test.ts:13` |
| no reutiliza el IV: dos cifrados idénticos con la misma clave difieren y llevan IV distinto | RN-009 | `packages/core/test/security.test.ts:35` |
| la clave de una persona no abre el archivo de otra | RN-009 | `packages/core/test/security.test.ts:64` |
| una instancia cifrada escribe worker-accounts.json junto a las claves y no lo publica | Step 5 | `packages/cli/test/auth.test.ts:97` |
| sin --keys-out no se escribe ningún archivo de cuentas | A3 | `packages/cli/test/auth.test.ts:114` |
| el archivo de claves contiene solo las personas, nunca la clave maestra | Step 5 | `packages/cli/test/auth.test.ts:216` |
| los archivos de claves solo los puede leer su propietario | Step 5 | `packages/cli/test/auth.test.ts:222` |
| config.json no publica a quien administra | Step 4 | `packages/cli/test/auth.test.ts:241` |
| avisa si hay administradores y no hay servicio de claves | Step 4 | `packages/cli/test/auth.test.ts:247` |
| recibe en el servicio de claves una entrada solo con el rol | Step 5 | `packages/cli/test/auth.test.ts:257` |
