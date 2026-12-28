---
id: UC-013
name: sendReminders
title: Enviar recordatorios
actor: Planificador
package: Publicación
requirement: RF-012
entryPoints: "git-wrapped reminders"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-013 Enviar recordatorios

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/sendReminders/README.md) | [Diseño](../../../design/use-cases/sendReminders/README.md) | [Implementación](../../../implementation/use-cases/sendReminders/README.md) | [Pruebas](../../../implementation/use-cases/sendReminders/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Planificador |
| Paquete | Publicación |
| Objetivo | Indicar a un flujo de trabajo programado cuántos días faltan para el día en que se genera el Wrapped y qué recordatorio toca hoy. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-012 |
| Entidades de dominio | Reminder, Configuration |

## Contexto

Las personas que preparan la publicación necesitan un aviso antes de `publish_on`. La orden solo responde; el flujo que la ejecuta decide cómo avisar (una incidencia, un mensaje).

## Precondiciones

- Una configuración válida; `publish_on` establecido como `MM-DD` para que exista un recordatorio.

## Postcondiciones

- Éxito: La orden imprime `left`, `due`, `none` y `publish_on`.
- Fallo: La orden se detiene con un mensaje que nombra el recordatorio o la configuración no válidos.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Ejecuta `git-wrapped reminders` cada día. | Lee y valida la configuración. |
| 2 | — | Calcula los días que faltan hasta la próxima aparición de `publish_on` (0 si es hoy). |
| 3 | — | Los compara con los desplazamientos de la lista (por defecto 30d, 14d, 7d, 3d, 2d, 1d; `d`, `w` y `m` son días, semanas y meses de 30 días). |
| 4 | Actúa según la salida. | Imprime `left`, `due` (el recordatorio que toca, o vacío), `none` (verdadero cuando no toca nada) y `publish_on`. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 2 | `publish_on` no está establecido. | Imprime `left=`, `due=` y `none=true`. | Fin |
| A2 | 3 | Un desplazamiento de `--remind` no es válido. | Se detiene con «Aviso no válido». | Fin |
| A3 | 2 | Se indica `--today`. | Usa esa fecha en lugar de hoy, para probarlo. | Paso 3 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-016 | Un recordatorio toca cuando los días que faltan para `publish_on` coinciden con uno de los desplazamientos de la lista (por defecto 30, 14, 7, 3, 2 y 1 días). |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
