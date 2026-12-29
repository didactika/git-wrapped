---
id: UC-007
name: manageSignInProviders
title: Administrar los proveedores de acceso
actor: Administrador
package: Administración
requirement: RF-007, RF-008
entryPoints: "#/admin/signin"
includes: applyConfiguration
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-007 Administrar los proveedores de acceso

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/manageSignInProviders/README.md) | [Diseño](../../../design/use-cases/manageSignInProviders/README.md) | [Implementación](../../../implementation/use-cases/manageSignInProviders/README.md) | [Pruebas](../../../implementation/use-cases/manageSignInProviders/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Administrador |
| Paquete | Administración |
| Objetivo | Decidir qué botones de acceso muestra la pantalla de inicio de sesión, renombrarlos y ordenarlos, añadir un proveedor de cualquier plataforma del catálogo que ofrezca inicio de sesión, comprobar direcciones y obtener el YAML de la sección `auth`. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-007, RF-008 |
| Entidades de dominio | SignInProvider, Configuration |

## Contexto

Quién puede iniciar sesión depende de proveedores que solo define la configuración de la instancia. La administración los edita aquí y ve la pantalla de acceso que producen.

## Precondiciones

- La sesión tiene el rol de administración.

## Postcondiciones

- Éxito: La página muestra la vista previa de los botones de acceso y el YAML de `auth`; no se escribe nada hasta aplicarlo.
- Fallo: Los campos incompletos quedan marcados y el YAML no puede aplicarse.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Abre **Inicio de sesión**. | Lee los proveedores de la configuración publicada y muestra la dirección de redirección que debe registrarse en cada proveedor. |
| 2 | Activa o desactiva un proveedor, lo mueve, renombra su botón o lo quita. | Actualiza la vista previa de los botones de acceso y el YAML. |
| 3 | Añade un proveedor, elige su plataforma y rellena los campos que esa plataforma necesita: el identificador de cliente y, cuando corresponde, el servidor, la dirección del servicio de acceso o el directorio. | Valida cada campo (obligatorio, servidor, dirección https, longitud, duplicados). |
| 4 | Selecciona **Comprobar conexión**. | Consulta la dirección sin iniciar sesión y dice si es accesible. |
| 5 | Aplica el resultado. | Incluye [applyConfiguration](../applyConfiguration/README.md). |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 3 | Un campo está vacío, un servidor o una dirección no es válido, o un proveedor está repetido. | Muestra el mensaje de ese campo y desactiva la salida. | Paso 3 |
| A2 | 4 | La dirección no responde. | Muestra «No accesible». | Paso 2 |
| A3 | 1 | No hay ningún proveedor. | Muestra «Aún no hay ningún proveedor»: nadie puede iniciar sesión hasta añadir uno. | Paso 3 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-014 | Solo se ofrecen y se publican los proveedores activados y completos. Los proveedores de GitHub y Bitbucket Cloud necesitan la dirección del servicio de inicio de sesión; los de GitLab y Azure DevOps no pueden tenerla; los de Gitea, Forgejo y Codeberg pueden tenerla. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
