---
id: UC-013
name: sendReminders
title: Enviar recordatorios
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-013 Enviar recordatorios — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/sendReminders/README.md) | **Análisis** | [Diseño](../../../design/use-cases/sendReminders/README.md) | [Implementación](../../../implementation/use-cases/sendReminders/README.md) | [Pruebas](../../../implementation/use-cases/sendReminders/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/sendReminders/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| BuildCommand | boundary | La orden `reminders` y su salida. |
| ReminderChecker | control | Cuenta los días y halla el recordatorio que toca. |
| Reminder | entity | Los desplazamientos anteriores a `publish_on`. |
| Configuration | entity | Guarda `publish_on`. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

La orden no tiene efectos secundarios: nunca envía nada.
