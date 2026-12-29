---
id: UC-018
name: changeYear
title: Pasar al año nuevo
actor: Planificador
package: Publicación
requirement: RF-018
entryPoints: "period.rollover"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-018 Pasar al año nuevo

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/changeYear/README.md) | [Diseño](../../../design/use-cases/changeYear/README.md) | [Implementación](../../../implementation/use-cases/changeYear/README.md) | [Pruebas](../../../implementation/use-cases/changeYear/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Planificador |
| Paquete | Publicación |
| Objetivo | Mantener el año que acaba de terminar como Wrapped actual hasta el día del cambio y, desde entonces, el año nuevo. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-018 |
| Entidades de dominio | Configuration, Period, Wrapped |

## Contexto

Con un periodo de año natural y sin año escrito en la configuración, el año del Wrapped actual depende de la fecha de la compilación.

## Precondiciones

- `period.mode` es `calendar-year` y `period.year` no está definido.

## Postcondiciones

- Éxito: Cada Wrapped del sitio tiene como actual el año que indica la regla, y los anteriores siguen disponibles.
- Fallo: La compilación falla y se mantiene el sitio anterior.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Inicia una compilación. | Toma el día en la zona horaria de la configuración. |
| 2 | — | Toma el año anterior mientras el día sea anterior a `period.rollover`, y el año nuevo desde ese día. |
| 3 | — | Crea el Wrapped del periodo actual y de cada año anterior con actividad. |
| 4 | — | Publica el sitio; la actualización en directo del navegador sigue la misma regla. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 2 | `period.year` está escrito. | Usa ese año sea cual sea la fecha. | Paso 3 |
| A2 | 3 | El periodo actual no tiene actividad de una persona. | Ofrece como actual el último año con actividad. | Paso 4 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-026 | Con un periodo de año natural y sin año en la configuración, el año que acaba de terminar sigue siendo el actual hasta el día de `period.rollover` (1 de febrero de forma predeterminada) del año siguiente, contado en la zona horaria de la configuración. |
| RN-031 | Un periodo sin actividad no se ofrece; cuando el actual no tiene ninguna, pasa a ser el actual el último anterior con actividad. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
