---
id: UC-006
name: chooseData
title: Elegir los datos
actor: Administrador
package: Administración
requirement: RF-006, RF-008, RF-019
entryPoints: "#/admin/data"
includes: applyConfiguration
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Elegir los datos

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/chooseData/README.md) | [Diseño](../../../design/use-cases/chooseData/README.md) | [Implementación](../../../implementation/use-cases/chooseData/README.md) | [Pruebas](../../../implementation/use-cases/chooseData/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Administrador |
| Paquete | Administración |
| Objetivo | Fijar el periodo, las fuentes y los filtros de repositorios, obtener el YAML que lo aplica y ver el estado de las credenciales. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-006, RF-008, RF-019 |
| Entidades de dominio | Configuration, Source, Period |

## Contexto

Los datos que lee una instancia son configuración. El área de administración permite editarlos con validación y vista previa en lugar de escribir YAML a mano.

## Precondiciones

- La sesión tiene el rol de administración.

## Postcondiciones

- Éxito: La página muestra una configuración válida y el YAML de los cambios; no se escribe nada hasta aplicar el YAML.
- Fallo: Los campos con error quedan marcados y el YAML no puede aplicarse hasta corregirlos.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Abre **Selección de datos** y rellena el periodo y los filtros, y añade o edita fuentes de cualquier plataforma del catálogo, cada una con los campos de su plataforma. | Valida cada campo mientras se escribe y el resultado completo con el mismo esquema que usa la compilación, y muestra «Configuración válida» o «Error de configuración». |
| 2 | Aplica el resultado. | Incluye [applyConfiguration](../applyConfiguration/README.md). |
| 3 | Consulta la tarjeta **Credenciales** y abre los pasos de una credencial. | Muestra el estado que encontró la última compilación para cada fuente y los pasos propios del despliegue de la instancia, cada uno con un botón para copiar. No pide ni muestra ningún valor. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | Un campo está vacío o no es válido, o la configuración no pasa el esquema. | Marca el campo, muestra el motivo y desactiva copiar, descargar y solicitud de cambios. | Paso 1 |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
