---
id: UC-013
name: sendReminders
title: Enviar recordatorios
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-013 Enviar recordatorios — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/sendReminders/README.md) | [Análisis](../../../analysis/use-cases/sendReminders/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/sendReminders/README.md) | [Pruebas](../../../implementation/use-cases/sendReminders/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/sendReminders/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| reminders (command) | orden | `packages/cli/src/cli.ts:101` |
| daysUntil | núcleo | `packages/core/src/reminders.ts:6` |
| offsetDays | núcleo | `packages/core/src/reminders.ts:15` |
| dueReminder | núcleo | `packages/core/src/reminders.ts:23` |
| DEFAULT_REMINDERS | núcleo | `packages/core/src/reminders.ts:27` |

## Secuencia

![Enviar recordatorios](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| `git-wrapped reminders` | `--config`, `--remind`, `--today` | Líneas `left=`, `due=`, `none=`, `publish_on=` | Recordatorio o configuración no válidos |

## Datos que toca

| Dato | Operación |
| --- | --- |
| `config/wrapped.yml` | Leer |
