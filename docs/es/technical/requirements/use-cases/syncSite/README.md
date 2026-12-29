---
id: UC-009
name: syncSite
title: Sincronizar el sitio
actor: Administrador
package: Administración
requirement: RF-009
entryPoints: "#/admin/sync"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-009 Sincronizar el sitio

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/syncSite/README.md) | [Diseño](../../../design/use-cases/syncSite/README.md) | [Implementación](../../../implementation/use-cases/syncSite/README.md) | [Pruebas](../../../implementation/use-cases/syncSite/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Administrador |
| Paquete | Administración |
| Objetivo | Iniciar el flujo de publicación del repositorio para que el sitio se construya y se publique de nuevo. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-009 |
| Entidades de dominio | Configuration, Session |

## Contexto

Tras fusionar un cambio de configuración, o cuando los datos deben leerse de nuevo, la administración no necesita salir del sitio para iniciar el flujo de trabajo.

## Precondiciones

- La sesión procede de GitHub, tiene el rol de administración y acceso de escritura al repositorio.
- El sitio conoce su repositorio y su flujo de trabajo (`repository`, `workflow` en `data/config.json`).

## Postcondiciones

- Éxito: Se inicia una ejecución del flujo de trabajo en la rama predeterminada y la página enlaza a las ejecuciones.
- Fallo: Un mensaje indica el motivo y no se inicia nada.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Abre **Sincronizar**. | Muestra el repositorio, el flujo de trabajo y cuándo se generaron los datos. |
| 2 | Selecciona **Sincronizar ahora**. | Lee la rama predeterminada del repositorio y pide a GitHub que lance el flujo de trabajo en ella, con el token de la persona administradora. |
| 3 | — | Muestra «Sincronización iniciada» con **Ver ejecuciones**. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | La sesión es de demostración. | Muestra «No disponible en la demostración». | Fin |
| A2 | 1 | La sesión no es de GitHub. | Muestra «Se necesita una cuenta de GitHub». | Fin |
| A3 | 1 | El sitio no conoce su repositorio. | Muestra «Repositorio no configurado». | Fin |
| A4 | 2 | La sesión aún no tiene permiso de escritura. | El botón pide permitir el acceso a GitHub, inicia sesión de nuevo con el permiso `repo` y vuelve a la pestaña. | Paso 2 |
| A5 | 2 | GitHub rechaza o falla. | Muestra el motivo: no autorizado, prohibido, no encontrado, el flujo no tiene `workflow_dispatch`, o red. | Fin |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-012 | Una sesión dura como máximo ocho horas (o la vida del token del proveedor si es menor), vive en el almacenamiento de sesión de la pestaña y se borra al cerrar sesión. |
| RN-013 | Una cuenta es administradora cuando lo indica el servicio de claves o, en una instancia sin cifrado, cuando su inicio de sesión está en `admins` (`login` para github.com, `servidor/usuario` para cualquier otro). Solo administra la cuenta escrita, no las demás cuentas de la misma persona. En una instancia cifrada con `admin_by_link`, un enlace personal también administra cuando el archivo que abre lo indica, algo que la compilación escribe para una persona con alguna cuenta en `admins`. Quien visita una demostración recibe exactamente el rol que eligió. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
