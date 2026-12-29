---
id: UC-005
name: reviewTeam
title: Revisar al equipo
actor: Administrador
package: Administración
requirement: RF-005
entryPoints: "#/admin/overview"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-005 Revisar al equipo

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/reviewTeam/README.md) | [Diseño](../../../design/use-cases/reviewTeam/README.md) | [Implementación](../../../implementation/use-cases/reviewTeam/README.md) | [Pruebas](../../../implementation/use-cases/reviewTeam/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Administrador |
| Paquete | Administración |
| Objetivo | Ver a todas las personas que han contribuido a los proyectos seleccionados, con filtros, totales, commits por mes y un panel de detalles. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-005 |
| Entidades de dominio | Person, ActivityEvent, Source |

## Contexto

La administración necesita saber quién forma parte de la instancia y cuánto se ha movido cada proyecto, sin clasificar a nadie.

## Precondiciones

- La sesión tiene el rol de administración.
- La instancia publica `data/summary.json` o, si está cifrada, la sesión puede descifrar `data/admin/site.enc`, que lo contiene.

## Postcondiciones

- Éxito: La lista y los totales reflejan los filtros; no cambia nada en los datos.
- Fallo: La pestaña indica que la instancia no publica un resumen de personas.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Abre **Resumen**. | Lee el resumen (`data/summary.json`, o `data/admin/site.enc` descifrado en una instancia cifrada) y muestra los filtros, los botones de proyecto, los totales, el gráfico y la tabla. |
| 2 | Busca a una persona, fija el mes inicial o deja proyectos fuera. | Recalcula los totales, el gráfico mensual y la tabla, siempre por orden alfabético. |
| 3 | Selecciona una persona o un mes. | Abre un panel con los detalles y flechas al elemento anterior y siguiente. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | No hay resumen, o la sesión no puede descifrarlo. | Muestra «Esta instancia no publica un resumen de personas». | Fin |
| A2 | 2 | Ninguna persona coincide con los filtros. | Muestra «Nadie coincide» y ofrece quitar los filtros. | Paso 2 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-007 | Los mensajes de commit nunca se publican como texto y las direcciones de correo nunca se publican. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
