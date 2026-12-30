---
id: UC-021
name: announceYear
title: Anunciar un año abierto
actor: Planificador
package: Publicación
requirement: RF-022
entryPoints: "git-wrapped notify"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-021 Anunciar un año abierto

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/announceYear/README.md) | [Diseño](../../../design/use-cases/announceYear/README.md) | [Implementación](../../../implementation/use-cases/announceYear/README.md) | [Pruebas](../../../implementation/use-cases/announceYear/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Planificador |
| Paquete | Publicación |
| Objetivo | Avisar a las personas suscritas de que el Wrapped de un año está abierto. |
| Tipo | Primario, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-022 |
| Entidades del dominio | Configuration |

## Contexto

Mientras un año está cerrado, existe en GitHub o GitLab una incidencia de ese año a la que suscribirse. Tras una publicación, el comando publica en ella un comentario cuando el año se ha abierto.

## Precondiciones

- `notifications` está configurado y `notify.enabled` es `true`.
- El token de cada canal es el de una aplicación o un token de acceso de proyecto o de grupo.

## Postcondiciones

- Éxito: cada año aún cerrado tiene una incidencia, y cada año abierto con una incidencia creada mientras estaba cerrado tiene un aviso.
- Fallo: el comando nombra cada canal que no pudo enviar y termina con error.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Ejecuta `git-wrapped notify` tras una publicación. | Lee la configuración. |
| 2 | — | Verifica la identidad del token de cada canal. |
| 3 | — | Crea la incidencia de cada año aún cerrado que no la tiene. |
| 4 | — | Por cada año abierto con incidencia y sin aviso, publica el aviso con el año y la dirección del sitio. |
| 5 | — | Envía el aviso al webhook, una vez, desde el primer canal de incidencias. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | Los avisos están desactivados o el sitio es una demostración. | Indica que no se envía nada. | Fin |
| A2 | 1 | Se indica `--dry-run`. | Muestra lo que se enviaría sin contactar con nadie. | Fin |
| A3 | 2 | No se puede verificar la identidad o el rol del token. | No envía nada por ese canal. | Paso 2 del canal siguiente |
| A4 | 4 | El registro del aviso ya existe. | No publica nada. | Paso 4 del año siguiente |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-040 | El aviso de que un año está abierto se envía solo con `notifications` configurado y `notify.enabled`, en una incidencia del año creada mientras este estaba cerrado, una sola vez y como máximo siete días después del día en que se genera. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)
