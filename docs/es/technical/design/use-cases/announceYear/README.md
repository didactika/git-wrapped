---
id: UC-021
name: announceYear
title: Anunciar un año abierto
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-021 Anunciar un año abierto: realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/announceYear/README.md) | [Análisis](../../../analysis/use-cases/announceYear/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/announceYear/README.md) | [Pruebas](../../../implementation/use-cases/announceYear/README.md#pruebas) |

## Elementos

| Elemento de diseño | Tipo | Código |
| --- | --- | --- |
| notify (comando) | comando | `packages/cli/src/cli.ts:135` |
| notify | control | `packages/cli/src/notify.ts:147` |
| Tableros de GitHub y GitLab | boundary | `packages/cli/src/notify.ts:55`, `packages/cli/src/notify.ts:96` |
| yearsToWaitFor, yearIsOpen, noticeText | núcleo | `packages/core/src/notifications.ts:48` |

## Secuencia

![Anunciar un año abierto](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| `git-wrapped notify` | `--config`, `--dry-run` | Una línea de registro por incidencia y aviso | Un canal que no se puede verificar o alcanzar |

## Datos afectados

| Datos | Operación |
| --- | --- |
| Configuración y almacén de ajustes | Lectura |
| Incidencias y comentarios de la plataforma | Lectura y creación |
