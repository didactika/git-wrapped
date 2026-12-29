---
id: UC-011
name: encryptAndPublishPrivateData
title: Cifrar y publicar datos privados
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-011 Cifrar y publicar datos privados — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/encryptAndPublishPrivateData/README.md) | [Análisis](../../../analysis/use-cases/encryptAndPublishPrivateData/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md) | [Pruebas](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/encryptAndPublishPrivateData/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| masterKey | canalización | `packages/cli/src/pipeline.ts:277` |
| writeSite (encrypt branch) | canalización | `packages/cli/src/pipeline.ts:347` |
| deriveKey, encryptJSON | núcleo | `packages/core/src/crypto.ts:56` |
| assertKey | núcleo | `packages/core/src/crypto.ts:41` |
| identify | compilación | `packages/cli/src/identity.ts:82` |
| workerAccounts | compilación | `packages/cli/src/auth.ts:120` |
| assertNoSecrets | seguridad | `packages/cli/src/harden.ts:225` |

## Secuencia

![Cifrar y publicar datos privados](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| deriveKey | secreto maestro, identificador | Clave de 256 bits en base64url | Identificador vacío, maestro corto o malo |
| encryptJSON / decryptJSON | valor, clave, nombre del archivo / blob, clave, nombre del archivo | base64url (formato, IV, texto cifrado, etiqueta) / valor | Siempre el mismo mensaje al fallar |

## Datos que toca

| Dato | Operación |
| --- | --- |
| `data/people/<archivo>.enc` (uno por persona, uno por año publicado y, para una persona administradora, uno por año oculto como vista previa) | Crear |
| `keys.json`, `worker-accounts.json` (fuera del sitio) | Crear |
