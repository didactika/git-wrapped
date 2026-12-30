---
id: UC-002
name: viewMyWrapped
title: Ver mi Wrapped
actor: Persona
package: Wrapped
requirement: RF-002
entryPoints: "#/home, #/wrapped/<year>?s=<n>"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-002 Ver mi Wrapped

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/viewMyWrapped/README.md) | [Diseño](../../../design/use-cases/viewMyWrapped/README.md) | [Implementación](../../../implementation/use-cases/viewMyWrapped/README.md) | [Pruebas](../../../implementation/use-cases/viewMyWrapped/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Persona |
| Paquete | Wrapped |
| Objetivo | Ver la portada de un año y reproducir su historia, abriendo los detalles de cada pantalla. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-002 |
| Entidades de dominio | Wrapped, Period, Statistics, Archetype, Badge |

## Contexto

Tras iniciar sesión, la persona ve las cifras de su año como una historia y puede volver a años anteriores.

## Precondiciones

- La persona tiene una sesión con el rol de persona.

## Postcondiciones

- Éxito: La historia del año elegido se reproduce y sus detalles se abren; no cambia nada en los datos.
- Fallo: La portada explica que no hay Wrapped, que no hay acceso o que hubo un error, y ofrece el siguiente paso.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Llega a la portada. | Carga el Wrapped de la cuenta (el archivo público hallado mediante el índice, o el archivo cifrado descifrado en el navegador) y muestra el saludo, el selector de año cuando hay varios (botones hasta cuatro, una lista a partir de cinco), el banner y el año en cifras. Solo se carga el archivo del año que se muestra. |
| 2 | Elige un año. | Muestra el banner y las cifras de ese año. |
| 3 | Selecciona **Abrir mi Wrapped**. | Abre el reproductor con las pantallas que existen para ese año y empieza la música con el primer gesto. |
| 4 | Se mueve por la historia, la pausa, pasa a pantalla completa. | Avanza sola, atiende teclas, toques y deslizamientos, y cambia la música con cada pantalla. |
| 5 | Pulsa un día, un mes, una hora, un lenguaje, un repositorio, una palabra, una persona o una insignia. | Pausa la historia y abre una hoja con el detalle y los elementos siguiente y anterior. |
| 6 | Selecciona el botón de compartir. | Guarda la pantalla como una imagen de 1080 píxeles de ancho, o abre el menú de compartir del dispositivo. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | La cuenta no está en los datos publicados. | Muestra «Aún no hay un Wrapped publicado para tu cuenta» y, con GitHub, ofrece **Actualizar mis datos**. | Fin |
| A2 | 1 | La instancia está cifrada y la cuenta no es miembro. | Muestra «Esta cuenta no es miembro» y el área de administración si la cuenta es de administración. | Fin |
| A3 | 1 | No se puede cargar o descifrar el archivo. | Muestra «No se pudo cargar tu Wrapped». | Fin |
| A4 | 3 | El año tiene menos de dos pantallas. | Muestra «Todavía no hay datos suficientes» y no ofrece la historia. | Paso 2 |
| A5 | 6 | No se puede crear la imagen. | Muestra un mensaje breve al pie de la historia. | Paso 4 |
| A6 | 1 | El sitio aún no publica ningún año. | Saluda a la persona e indica cuándo se abre el próximo Wrapped; quien administra dispone además de la página Años y, en una instancia cifrada, de la vista previa del suyo. | Fin |
| A7 | 1 | Hay años publicados y la persona no tiene actividad en ninguno. | Lo indica y, cuando se sabe, qué Wrapped llega después. | Fin |
| A8 | 2 | La persona pulsa una tarjeta del año en cifras. | Abre el detalle de esa cifra; al cerrarlo vuelve a la tarjeta. | Paso 2 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-003 | Una pantalla de la historia existe solo cuando hay datos para ella. |
| RN-004 | Una condición cuyos datos faltan se ignora, nunca se trata como falsa. Un arquetipo cuyas métricas faltan por completo se ignora. |
| RN-005 | Una persona recibe el arquetipo con la puntuación ponderada más alta; se añade un modificador cuando se cumple su condición. Una insignia con rareza `auto` toma su rareza del porcentaje de personas que la obtienen. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
