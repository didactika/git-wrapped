---
id: UC-011
name: encryptAndPublishPrivateData
title: Cifrar y publicar datos privados
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-011 Cifrar y publicar datos privados — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/encryptAndPublishPrivateData/README.md) | [Análisis](../../../analysis/use-cases/encryptAndPublishPrivateData/README.md) | [Diseño](../../../design/use-cases/encryptAndPublishPrivateData/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/encryptAndPublishPrivateData/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| masterKey | canalización | `packages/cli/src/pipeline.ts:214` |
| writeSite | canalización | `packages/cli/src/pipeline.ts:239` |
| deriveKey | núcleo | `packages/core/src/crypto.ts:53` |
| encryptJSON | núcleo | `packages/core/src/crypto.ts:60` |
| decryptJSON | núcleo | `packages/core/src/crypto.ts:70` |
| workerAccounts, workerKey | compilación | `packages/cli/src/auth.ts:54` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| cifra los datos por persona y no publica nombres | Flujo principal | `packages/cli/test/pipeline.test.ts:61` |
| en modo cifrado, ni la clave maestra ni las personales aparecen en la salida | Paso 6 | `packages/cli/test/harden.test.ts:914` |
| una clave maestra corta o mal formada se rechaza sin mostrarla | A1 | `packages/cli/test/harden.test.ts:896` |
| rechaza una etiqueta alterada, un IV alterado y un texto cifrado alterado | RN-009 | `packages/core/test/security.test.ts:13` |
| no reutiliza el IV: dos cifrados idénticos con la misma clave difieren y llevan IV distinto | RN-009 | `packages/core/test/security.test.ts:35` |
| la clave de una persona no abre el archivo de otra | RN-009 | `packages/core/test/security.test.ts:63` |
| una instancia cifrada escribe worker-accounts.json junto a las claves y no lo publica | Paso 5 | `packages/cli/test/auth.test.ts:91` |
| sin --keys-out no se escribe ningún archivo de cuentas | A3 | `packages/cli/test/auth.test.ts:108` |
