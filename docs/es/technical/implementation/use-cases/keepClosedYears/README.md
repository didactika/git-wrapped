---
id: UC-020
name: keepClosedYears
title: Conservar los años cerrados
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-020 Conservar los años cerrados — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/keepClosedYears/README.md) | [Análisis](../../../analysis/use-cases/keepClosedYears/README.md) | [Diseño](../../../design/use-cases/keepClosedYears/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/keepClosedYears/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/keepClosedYears/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| openArchive | servicio | `packages/cli/src/archive.ts:109` |
| syncArchive | servicio | `packages/cli/src/archive.ts:212` |
| restoreArchive | comando | `packages/cli/src/archive-branch.ts:14` |
| keepYears | compilación | `packages/cli/src/pipeline.ts:384` |
| STATS_VERSION | constante | `packages/core/src/stats.ts` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| keeps the closed years and publishes them when the sources no longer give them | Flujo principal | `packages/cli/test/archive.test.ts:51` |
| wins over the sources until a rebuild is asked for | A3, RN-037 | `packages/cli/test/archive.test.ts:63` |
| a wrong key stops the build and overwrites nothing | A1 | `packages/cli/test/archive.test.ts:181` |
| a new master key with the previous one encrypts everything again | A2 | `packages/cli/test/archive.test.ts:205` |
| does not publish who was taken out of “people” | A5 | `packages/cli/test/archive.test.ts:99` |
| is one commit with no history, replaced only over the one the build read | Paso 4 | `packages/cli/test/archive.test.ts:322` |
| marks what was computed with something unread, and replaces it when a later build reads no less | A7 | `packages/cli/test/archive.test.ts:121` |
| a source added after archiving does not change the closed years | Step 3, RN-037 | `packages/cli/test/archive.test.ts:144` |
