---
id: UC-013
name: sendReminders
title: Enviar recordatorios
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-013 Enviar recordatorios — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/sendReminders/README.md) | [Análisis](../../../analysis/use-cases/sendReminders/README.md) | [Diseño](../../../design/use-cases/sendReminders/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/sendReminders/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/sendReminders/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| reminders (command) | orden | `packages/cli/src/cli.ts:101` |
| daysUntil | núcleo | `packages/core/src/reminders.ts:6` |
| dueReminder | núcleo | `packages/core/src/reminders.ts:23` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| calcula la cuenta atrás y qué aviso toca | Pasos 2 y 3 | `packages/collect/test/collect.test.ts:127` |
