---
id: UC-003
name: viewJourney
title: Ver mi trayectoria
actor: Persona
package: Wrapped
requirement: RF-003
entryPoints: "#/journey"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-003 Ver mi trayectoria

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/viewJourney/README.md) | [Diseño](../../../design/use-cases/viewJourney/README.md) | [Implementación](../../../implementation/use-cases/viewJourney/README.md) | [Pruebas](../../../implementation/use-cases/viewJourney/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Persona |
| Paquete | Wrapped |
| Objetivo | Ver cada año en una línea de tiempo, las tendencias entre años, dos años lado a lado y los detalles en un panel. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-003 |
| Entidades de dominio | Wrapped, Period, Statistics |

## Contexto

Una persona con datos de varios años quiere ver cómo cambió su trabajo, no solo un año.

## Precondiciones

- El Wrapped de la cuenta está cargado y tiene al menos un año.

## Postcondiciones

- Éxito: Los gráficos y la comparación muestran las cifras de los años elegidos; no cambia nada en los datos.
- Fallo: Una página explica que no hay años que mostrar y vuelve a la portada.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Selecciona **Explorar mis estadísticas**. | Resume cada periodo del Wrapped y muestra la línea de tiempo con una tarjeta por año, la más reciente primero. |
| 2 | Elige los años (al principio, los cinco más recientes) y la medida en la pestaña **Tendencias**. | Dibuja los gráficos de año, mes, lenguaje, hora, día de la semana, colaboración y repositorio para los años elegidos. |
| 3 | Selecciona una barra. | Abre un panel con las cifras de ese año o mes y flechas al elemento anterior y siguiente. |
| 4 | Abre la pestaña **Comparar años** y elige dos años. | Muestra una tabla con cada cifra de ambos años y su cambio, y las horas y los lenguajes de cada uno. |
| 5 | Selecciona **Abrir el Wrapped** de un año. | Abre la historia de ese año. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | El Wrapped no tiene años. | Muestra «Aún no hay años que mostrar» y un botón para volver. | Fin |
| A2 | 4 | Solo hay un año. | La pestaña **Comparar años** no se ofrece: para comparar hacen falta al menos dos. | Paso 2 |
| A3 | 2 | Las fuentes no informan de revisiones. | Se omite el gráfico de colaboración. | Paso 3 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-006 | Con un periodo de año natural y `history: all`, se crea un Wrapped para cada año con actividad. Una persona sin commits, pull requests ni revisiones no recibe archivo. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
