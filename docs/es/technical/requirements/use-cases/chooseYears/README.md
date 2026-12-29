---
id: UC-019
name: chooseYears
title: Elegir los años publicados
actor: Administrador
package: Administración
requirement: RF-020
entryPoints: "#/admin/years"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-019 Elegir los años publicados

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/chooseYears/README.md) | [Diseño](../../../design/use-cases/chooseYears/README.md) | [Implementación](../../../implementation/use-cases/chooseYears/README.md) | [Pruebas](../../../implementation/use-cases/chooseYears/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Administrador |
| Paquete | Administración |
| Objetivo | Elegir qué años publica el sitio. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-020 |
| Entidades de dominio | Configuration, Period, Wrapped, ArchivedYear |

## Contexto

Un equipo con varios años de actividad decide cuáles ven sus miembros y si los siguientes se publican por sí solos.

## Precondiciones

- La sesión tiene el rol de administración.
- El periodo de la instancia es el año natural.

## Postcondiciones

- Éxito: el cambio de la clave `years` queda entre los cambios pendientes y se aplica en la siguiente compilación.
- Fallo: la configuración no cambia.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Abre **Años**. | Muestra la regla y cada año con su estado, sus personas y, cuando corresponde, el estado del archivo. |
| 2 | Elige qué años, o cambia un año. | Muestra el nuevo estado de cada año y un resumen de los años que se ganan y se pierden. |
| 3 | Aplica los cambios pendientes. | Continúa en UC-008. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | El periodo no es el año natural. | Indica que los años solo pueden elegirse con el año natural. | Fin |
| A2 | 2 | La regla no alcanza un año. | Su interruptor está desactivado y la página explica el motivo. | Paso 2 |
| A3 | 2 | El número de la regla no es válido. | Muestra el error y conserva la regla. | Paso 2 |
| A4 | 2 | La administración de una instancia cifrada abre la previsualización de un año oculto. | Muestra su propio Wrapped de ese año. | Paso 1 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-020 | Con `years`, un año se publica cuando está habilitado, o cuando es uno de los siguientes y ha llegado su día de generación, y no está cerrado. Un año oculto no está en ningún fichero publicado; en una instancia cifrada, la administración recibe una previsualización propia. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos

![Prototipos](./wireframes.svg)
