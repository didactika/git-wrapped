---
id: UC-004
name: updateMyData
title: Actualizar mis datos
actor: Persona
package: Wrapped
requirement: RF-004
entryPoints: "#/home (Update my data)"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-004 Actualizar mis datos

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/updateMyData/README.md) | [Diseño](../../../design/use-cases/updateMyData/README.md) | [Implementación](../../../implementation/use-cases/updateMyData/README.md) | [Pruebas](../../../implementation/use-cases/updateMyData/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Persona |
| Paquete | Wrapped |
| Objetivo | Recalcular el Wrapped en el navegador con la cuenta de GitHub, incluyendo repositorios privados y organizaciones si se desea. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-004 |
| Entidades de dominio | Wrapped, Session, ActivityEvent, Period |

## Contexto

El Wrapped publicado es tan antiguo como la última compilación y puede no incluir trabajo privado. La persona puede calcular su propio Wrapped ahora sin que nada salga del navegador.

## Precondiciones

- La sesión procede de un inicio de sesión con GitHub.

## Postcondiciones

- Éxito: El Wrapped de cada año hallado sustituye al cargado en la pestaña, marcado como actualizado ahora; no se guarda nada.
- Fallo: La tarjeta indica que la actualización no terminó y ofrece reintentar o iniciar sesión de nuevo; el Wrapped publicado se mantiene.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Selecciona **Actualizar mis datos**. | Lee a la persona, sus repositorios y las organizaciones escritas, con el token de GitHub de la sesión, e informa del avance. |
| 2 | — | Calcula un Wrapped para cada año natural con actividad y elige el actual según la fecha en la zona horaria de la configuración (RN-026). |
| 3 | — | Sustituye el Wrapped en memoria, indica cuántos periodos se calcularon y ofrece **Abrir**. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | La persona quiere repositorios privados y el inicio de sesión es de aplicación OAuth. | **Incluir mis repositorios privados** inicia sesión de nuevo pidiendo el permiso `repo`. | Paso 1 |
| A2 | 1 | La persona escribe organizaciones. | También se leen sus repositorios. | Paso 2 |
| A3 | 1 | GitHub responde 401 o 403. | Muestra «GitHub rechazó el acceso» con **Iniciar sesión de nuevo**. | Fin |
| A4 | 1 | Cualquier otro fallo. | Muestra «La actualización no terminó» con **Reintentar**. | Fin |
| A5 | 1 | La sesión es de GitLab, de un enlace personal o de demostración. | La tarjeta explica que la actualización en directo requiere iniciar sesión con GitHub y no ofrece nada que ejecutar. | Fin |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-017 | Una actualización en directo se calcula en el navegador a partir del token de GitHub de la sesión y nunca se guarda ni se envía a otro sitio. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
