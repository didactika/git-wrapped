---
id: UC-008
name: applyConfiguration
title: Aplicar los cambios de configuración
actor: Administrador
package: Administración
requirement: RF-008
entryPoints: "ConfigOutput (Copy, Download, Open a pull request)"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-008 Aplicar los cambios de configuración

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/applyConfiguration/README.md) | [Diseño](../../../design/use-cases/applyConfiguration/README.md) | [Implementación](../../../implementation/use-cases/applyConfiguration/README.md) | [Pruebas](../../../implementation/use-cases/applyConfiguration/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Administrador |
| Paquete | Administración |
| Objetivo | Llevar el YAML que produce una pestaña de administración al archivo de configuración: copiándolo, descargándolo o como una solicitud de cambios que no se fusiona. |
| Tipo | Secundario, esencial |
| Nivel | Subfunción |
| Requisito | RF-008 |
| Entidades de dominio | Configuration, Session |

## Contexto

Las pestañas de administración solo producen YAML. Aplicarlo es un paso aparte que siempre pasa por una revisión.

## Precondiciones

- Una pestaña ha producido un YAML válido.

## Postcondiciones

- Éxito: El YAML está en el portapapeles o en un archivo, o hay una solicitud de cambios abierta con la configuración fusionada.
- Fallo: Un mensaje indica el motivo y el YAML sigue disponible para copiarlo.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Selecciona **Copiar** o **Descargar**. | Pone el YAML en el portapapeles o guarda `wrapped-changes.yml`. |
| 2 | Selecciona **Abrir una solicitud de cambios** (sesión de GitHub, repositorio conocido). | Lee la rama predeterminada y el archivo de configuración, fusiona los cambios conservando comentarios y otras claves, crea una rama, confirma el archivo y abre la solicitud de cambios. |
| 3 | — | Muestra «Solicitud de cambios abierta» con un enlace a ella. No se fusiona nada. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 2 | La sesión aún no tiene permiso de escritura. | El botón pide permitir el acceso a GitHub e inicia sesión de nuevo con el permiso `repo`, volviendo a la misma pestaña. | Paso 2 |
| A2 | 2 | GitHub rechaza o falla. | Muestra el motivo: no autorizado, prohibido, no encontrado, la rama existe, archivo no válido o red. | Fin |
| A3 | 2 | La sesión es de demostración, de GitLab o no es de GitHub, o el repositorio es desconocido. | Solo se ofrecen copiar y descargar, con una pista para pegarlo en el archivo. | Paso 1 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-012 | Una sesión dura como máximo ocho horas (o la vida del token del proveedor si es menor), vive en el almacenamiento de sesión de la pestaña y se borra al cerrar sesión. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
