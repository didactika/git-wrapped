---
id: UC-017
name: extendWithModules
title: Ampliar el sitio con un módulo
actor: Administrador
package: Publicación
requirement: RF-017
entryPoints: "modules"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-017 Ampliar el sitio con un módulo

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/extendWithModules/README.md) | [Diseño](../../../design/use-cases/extendWithModules/README.md) | [Implementación](../../../implementation/use-cases/extendWithModules/README.md) | [Pruebas](../../../implementation/use-cases/extendWithModules/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Administrador |
| Paquete | Publicación |
| Objetivo | Añadir al Wrapped datos, pantallas, reglas y estilos propios sin cambiar git-wrapped. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-017 |
| Entidades de dominio | Configuration, ModuleData, RulePack, Wrapped |

## Contexto

Un módulo es una carpeta, un archivo o un paquete del repositorio que contiene la configuración. La compilación lo compila, ejecuta aislado su proveedor de datos y añade al sitio lo que declara.

## Precondiciones

- El módulo está dentro del directorio de trabajo de la compilación.

## Postcondiciones

- Éxito: El sitio contiene las pantallas, reglas y datos del módulo, en `modules.js`, `modules.css` y los archivos de las personas.
- Fallo: La compilación se detiene con el motivo y no se publica nada.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Escribe el módulo y lo incluye en `modules` (o pasa `--modules`). | Lee la configuración. |
| 2 | Compila el sitio. | Compila los módulos, comprueba que no usen interfaces prohibidas y valida lo que declaran. |
| 3 | — | Ejecuta el proveedor de datos una vez por periodo con los archivos de entrada declarados y añade pantallas, reglas y datos a cada Wrapped. |
| 4 | Publica el sitio. | El sitio muestra las pantallas del módulo a las personas que tienen los datos que necesitan. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 2 | Un módulo usa almacenamiento, red o código dinámico, o declara algo no válido o repetido. | Detiene la compilación y nombra el módulo y el motivo. | Fin |
| A2 | 3 | Falta un archivo de entrada obligatorio. | Detiene la compilación; la falta de un archivo opcional es un aviso. | Fin |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-027 | Los datos que aporta un módulo llegan únicamente al Wrapped del periodo para el que los devolvió su proveedor. |
| RN-029 | El proveedor de datos de un módulo se ejecuta aislado: sin red, sin variables de entorno y sin más archivos que las entradas que declara. |
| RN-030 | Un módulo no puede usar el almacenamiento ni la red del navegador ni código dinámico, y no puede repetir identificadores del motor o de otro módulo. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
