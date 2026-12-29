---
id: UC-020
name: keepClosedYears
title: Conservar los años cerrados
actor: Planificador
package: Publicación
requirement: RF-021
entryPoints: "git-wrapped build"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-020 Conservar los años cerrados

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/keepClosedYears/README.md) | [Diseño](../../../design/use-cases/keepClosedYears/README.md) | [Implementación](../../../implementation/use-cases/keepClosedYears/README.md) | [Pruebas](../../../implementation/use-cases/keepClosedYears/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Planificador |
| Paquete | Publicación |
| Objetivo | Conservar lo calculado sobre cada año cerrado, para que sobreviva a sus fuentes. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-021 |
| Entidades de dominio | Person, Wrapped, ArchivedYear, Configuration |

## Contexto

Los repositorios se eliminan, las credenciales caducan y las cuentas cambian. El archivo guarda el Wrapped calculado de cada persona y año cerrado, y la compilación lo publica desde allí.

## Precondiciones

- La configuración tiene la clave `archive`, el periodo de año natural e `history: all`.
- Una instancia cifrada dispone de su clave maestra.

## Postcondiciones

- Éxito: cada año cerrado con actividad está en el archivo y el sitio publica las cifras archivadas.
- Fallo: nada del archivo cambia y la compilación se detiene con el motivo.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Inicia una compilación. | Trae el archivo (en GitHub Actions, de la rama `wrapped-archive`) y comprueba cada fichero. |
| 2 | — | Lee todas las fuentes y anota si no se ha podido leer algo que cuenta en las cifras. |
| 3 | — | Por cada persona y año cerrado, toma la entrada archivada, o la calcula y la añade. |
| 4 | — | Escribe el sitio y después el archivo. En GitHub Actions, un segundo trabajo reemplaza la rama por un único commit. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | La rama existe y no puede leerse, o un fichero falta, está alterado o es de otra clave. | Se detiene e indica el motivo; no se sobrescribe nada. | Fin |
| A2 | 1 | La clave maestra ha cambiado y se indica `WRAPPED_MASTER_KEY_PREVIOUS`. | Abre el archivo con la clave anterior y lo cifra de nuevo con la nueva. | Paso 2 |
| A3 | 3 | Se pide reconstruir y las fuentes dan menos que el archivo. | Conserva la entrada archivada, salvo con `--force`. | Paso 3 |
| A7 | 3 | Una entrada está marcada como incompleta y las fuentes no dan menos que ella. | La sustituye sin que se pida; sigue marcada mientras algo no se pueda leer. | Paso 3 |
| A4 | 3 | Una entrada se calculó con otras estadísticas o datos de entrada. | La publica e informa de los años afectados. | Paso 3 |
| A5 | 3 | Una persona está excluida o ya no está en `people`. | No la publica ni la cuenta e informa de cuántas hay. Con `--forget`, borra sus años. | Paso 3 |
| A6 | 3 | Un archivo sin cifrar en un repositorio que otros pueden leer, con datos que no son solo públicos. | Se detiene con el motivo. | Fin |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-037 | Un año cerrado de una persona se archiva una vez; desde entonces se publica el archivo, hasta que se pida reconstruirlo. Una reconstrucción que perdería datos requiere `--force`. Una entrada calculada cuando no se pudo leer todo se marca como incompleta y se sustituye cuando una compilación lee al menos lo mismo. |
| RN-038 | En una instancia cifrada, cada entrada del archivo tiene una clave derivada de la clave maestra, la persona y el año, y un nombre opaco. Un fichero que no se abre o no es válido detiene la compilación. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)
