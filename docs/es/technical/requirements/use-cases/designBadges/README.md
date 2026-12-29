---
id: UC-016
name: designBadges
title: Diseñar insignias y arquetipos
actor: Administrador
package: Administración
requirement: RF-016, RF-008
entryPoints: "#/admin/studio"
includes: applyConfiguration
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-016 Diseñar insignias y arquetipos

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/designBadges/README.md) | [Diseño](../../../design/use-cases/designBadges/README.md) | [Implementación](../../../implementation/use-cases/designBadges/README.md) | [Pruebas](../../../implementation/use-cases/designBadges/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Administrador |
| Paquete | Administración |
| Objetivo | Crear o cambiar una insignia o un arquetipo, ver quién lo obtendría y guardarlo como un cambio del archivo de reglas. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-016, RF-008 |
| Entidades de dominio | RulePack, Badge, Archetype, Statistics |

## Contexto

Las insignias y los arquetipos de una instancia son reglas: las incorporadas, las de sus módulos y las de su archivo de reglas. El estudio edita el archivo de reglas con validación y una vista previa sobre las personas de la instancia.

## Precondiciones

- La sesión tiene el rol de administración.

## Postcondiciones

- Éxito: La regla figura entre los cambios y puede aplicarse.
- Fallo: Los campos erróneos quedan marcados y la regla no puede guardarse.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Abre **Insignias y arquetipos**. | Enumera las reglas incorporadas y las de la instancia, con el número de personas que obtendrían cada una. |
| 2 | Crea una regla o abre una y completa los nombres, el icono o emblema, la rareza y las condiciones o medidas. | Valida cada campo y muestra quién la obtendría y a cuántas personas les faltan los datos. |
| 3 | Guarda la regla en los cambios. | La añade a los cambios del archivo de reglas y nombra ese archivo en la configuración cuando falta. |
| 4 | Aplica los cambios. | Incluye [applyConfiguration](../applyConfiguration/README.md). |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 2 | Un campo está vacío o no es válido, o el identificador ya se usa. | Marca el campo y mantiene desactivado el guardado. | Paso 2 |
| A2 | 2 | La instancia está cifrada o no tiene datos publicados. | No muestra recuentos. | Paso 3 |
| A3 | 1 | La administración importa un archivo de reglas. | Enumera cada regla como nueva, sustituta de otra o con sus problemas; solo se importan las válidas. | Paso 4 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-004 | Una condición cuyos datos faltan se ignora, nunca se trata como falsa. Un arquetipo cuyas métricas faltan por completo se ignora. |
| RN-005 | Una persona recibe el arquetipo con la puntuación ponderada más alta; se añade un modificador cuando se cumple su condición. Una insignia con rareza `auto` toma su rareza del porcentaje de personas que la obtienen. |
| RN-028 | Una regla solo puede guardarse o importarse cuando todos sus campos son válidos. Una regla incorporada no se edita: un cambio es una regla con el mismo identificador en el archivo de reglas. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
