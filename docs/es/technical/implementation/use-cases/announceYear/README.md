---
id: UC-021
name: announceYear
title: Anunciar un año abierto
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-021 Anunciar un año abierto: implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/announceYear/README.md) | [Análisis](../../../analysis/use-cases/announceYear/README.md) | [Diseño](../../../design/use-cases/announceYear/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/announceYear/README.md#pruebas) |

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| notify (comando) | comando | `packages/cli/src/cli.ts:135` |
| notify | control | `packages/cli/src/notify.ts:147` |
| Reglas de los años | núcleo | `packages/core/src/notifications.ts:48` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| Incidencia de un año cerrado y un único aviso al abrirse | Pasos 3 y 4, A4 | `packages/cli/test/notify.test.ts:64` |
| Ensayo sin contactar con nadie | A2 | `packages/cli/test/notify.test.ts:150` |
