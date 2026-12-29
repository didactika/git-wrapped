---
id: UC-006
name: chooseData
title: Elegir los datos y diseñar insignias
actor: Administrador
package: Administración
requirement: RF-006, RF-008
entryPoints: "#/admin/data, #/admin/studio"
includes: applyConfiguration
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Elegir los datos y diseñar insignias

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/chooseData/README.md) | [Diseño](../../../design/use-cases/chooseData/README.md) | [Implementación](../../../implementation/use-cases/chooseData/README.md) | [Pruebas](../../../implementation/use-cases/chooseData/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Administrador |
| Paquete | Administración |
| Objetivo | Fijar el periodo, las fuentes y los filtros de repositorios, o diseñar una insignia y ver quién la obtendría, y obtener el YAML que lo aplica. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-006, RF-008 |
| Entidades de dominio | Configuration, Source, Period, RulePack, Badge |

## Contexto

Los datos que lee una instancia y las insignias que concede son configuración. El área de administración permite editarlos con validación y vista previa en lugar de escribir YAML a mano.

## Precondiciones

- La sesión tiene el rol de administración.

## Postcondiciones

- Éxito: La página muestra una configuración válida y el YAML de los cambios; no se escribe nada hasta aplicar el YAML.
- Fallo: Los campos con error quedan marcados y el YAML no puede aplicarse hasta corregirlos.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Abre **Selección de datos** y rellena el periodo y los filtros, y añade o edita fuentes de cualquier plataforma del catálogo, cada una con los campos de su plataforma. | Valida cada campo mientras se escribe y el resultado completo con el mismo esquema que usa la compilación, y muestra «Configuración válida» o «Error de configuración». |
| 2 | Abre **Insignias y arquetipos** y escribe un nombre, una métrica, una condición, un valor y un icono. | Evalúa la regla con las personas de los datos publicados y muestra la insignia, cuántas personas la obtendrían y su rareza. |
| 3 | Aplica el resultado. | Incluye [applyConfiguration](../applyConfiguration/README.md). |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | Un campo está vacío o no es válido, o la configuración no pasa el esquema. | Marca el campo, muestra el motivo y desactiva copiar, descargar y solicitud de cambios. | Paso 1 |
| A2 | 2 | La instancia está cifrada o no tiene datos publicados. | La vista previa indica que no hay datos publicados con los que probar la insignia. | Paso 3 |
| A3 | 2 | Nadie obtiene la insignia. | Muestra «nadie todavía». | Paso 3 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-004 | Una condición cuyos datos faltan se ignora, nunca se trata como falsa. Un arquetipo cuyas métricas faltan por completo se ignora. |
| RN-005 | Una persona recibe el arquetipo con la puntuación ponderada más alta; se añade un modificador cuando se cumple su condición. Una insignia con rareza `auto` toma su rareza del porcentaje de personas que la obtienen. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
