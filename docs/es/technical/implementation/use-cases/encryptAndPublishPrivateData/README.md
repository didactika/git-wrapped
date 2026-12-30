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
| masterKey | canalización | `packages/cli/src/pipeline.ts:277` |
| writeSite | canalización | `packages/cli/src/pipeline.ts:308` |
| deriveKey | núcleo | `packages/core/src/crypto.ts:56` |
| encryptJSON | núcleo | `packages/core/src/crypto.ts:69` |
| decryptJSON | núcleo | `packages/core/src/crypto.ts:79` |
| workerAccounts, workerKey | compilación | `packages/cli/src/auth.ts:120` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| cifra los datos por persona y no publica nombres | Flujo principal | `packages/cli/test/pipeline.test.ts:57` |
| en modo cifrado, ni la clave maestra ni las personales aparecen en la salida | Paso 6 | `packages/cli/test/harden.test.ts:194` |
| una clave maestra corta o mal formada se rechaza sin mostrarla | A1 | `packages/cli/test/harden.test.ts:176` |
| rechaza una etiqueta alterada, un IV alterado y un texto cifrado alterado | RN-009 | `packages/core/test/security.test.ts:13` |
| no reutiliza el IV: dos cifrados idénticos con la misma clave difieren y llevan IV distinto | RN-009 | `packages/core/test/security.test.ts:35` |
| la clave de una persona no abre el archivo de otra | RN-009 | `packages/core/test/security.test.ts:64` |
| una instancia cifrada escribe worker-accounts.json junto a las claves y no lo publica | Paso 5 | `packages/cli/test/auth.test.ts:97` |
| sin --keys-out no se escribe ningún archivo de cuentas | A3 | `packages/cli/test/auth.test.ts:120` |
| el archivo de claves contiene solo las personas, nunca la clave maestra | Paso 5 | `packages/cli/test/auth.test.ts:246` |
| los archivos de claves solo los puede leer su propietario | Paso 5 | `packages/cli/test/auth.test.ts:252` |
| config.json no publica a quien administra | Paso 4 | `packages/cli/test/auth.test.ts:271` |
| avisa si hay administradores y no hay servicio de claves | Paso 4 | `packages/cli/test/auth.test.ts:277` |
| recibe en el servicio de claves una entrada solo con el rol | Paso 5 | `packages/cli/test/auth.test.ts:287` |
