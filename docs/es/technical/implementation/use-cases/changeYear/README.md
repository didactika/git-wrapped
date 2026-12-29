---
id: UC-018
name: changeYear
title: Pasar al año nuevo
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-018 Pasar al año nuevo — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/changeYear/README.md) | [Análisis](../../../analysis/use-cases/changeYear/README.md) | [Diseño](../../../design/use-cases/changeYear/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/changeYear/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/changeYear/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| resolvePeriod | núcleo | `packages/core/src/period.ts:31` |
| periodsFor | servicio | `packages/cli/src/pipeline.ts:174` |
| offeredBundles | núcleo | `packages/core/src/bundle.ts:86` |
| buildLive | servicio | `packages/web/src/live.ts:9` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| con «01-01», %s en %s es %s | RN-026 | `packages/core/test/core.test.ts:256` |
| un año escrito no cambia con la fecha | A1 | `packages/core/test/core.test.ts:260` |
| valida el día y usa el 1 de febrero si no se dice | RN-026 | `packages/core/test/core.test.ts:265` |
| un año sin nada no se ofrece y el actual es el último con datos | A2 | `packages/core/test/core.test.ts:272` |
