---
id: UC-001
name: signIn
title: Iniciar sesión
actor: Persona
package: Acceso
requirement: RF-001
entryPoints: "#/login, ?code=&state=, #u=&k=, #/demo/person, #/demo/admin"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-001 Iniciar sesión

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/signIn/README.md) | [Diseño](../../../design/use-cases/signIn/README.md) | [Implementación](../../../implementation/use-cases/signIn/README.md) | [Pruebas](../../../implementation/use-cases/signIn/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Persona |
| Paquete | Acceso |
| Objetivo | Identificar a la persona visitante y abrir el acceso que le corresponde. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-001 |
| Entidades de dominio | Session, Account, SignInProvider, PersonalKey |

## Contexto

Nadie ve un Wrapped sin iniciar sesión. La persona inicia sesión con el proveedor de su cuenta, con un enlace personal o, en una demostración, con un rol.

## Precondiciones

- El sitio está publicado y se puede leer `data/config.json`.

## Postcondiciones

- Éxito: Existe una sesión en la pestaña con sus roles y la persona está en la portada, en el área de administración o en la dirección que pidió.
- Fallo: No se crea ninguna sesión, no se guarda nada y la pantalla de inicio de sesión explica el motivo.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Abre el sitio. | Muestra la pantalla de inicio de sesión con los proveedores activados y completos, los roles de demostración si es una demostración y el enlace personal. |
| 2 | Elige un proveedor. | Crea un `state` aleatorio (y un desafío PKCE cuando el proveedor lo ofrece), los guarda en el almacenamiento de sesión y envía a la persona al proveedor. |
| 3 | Autoriza la aplicación en el proveedor. | Recibe el código de un solo uso y el `state` en la dirección, los quita de la barra de direcciones y comprueba que el `state` es el que guardó. |
| 4 | — | Intercambia el código por un token (GitHub y Bitbucket Cloud mediante el servicio de inicio de sesión; GitLab, Azure DevOps y Gitea con el verificador PKCE; una instancia cifrada con Gitea hace el canje mediante el servicio) y lee el perfil. |
| 5 | — | Crea la sesión (ocho horas como máximo) con el identificador estable de la cuenta, descarta y revoca el token cuando nada más lo necesita, calcula los roles y abre la portada, el área de administración o la dirección que pidió la persona. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 2 | La persona tiene un enlace personal. | Toma el archivo y la clave del enlace, descarga el archivo cifrado, lo descifra, crea una sesión de tipo enlace y quita la clave de la barra de direcciones. | Paso 5 |
| A2 | 2 | El sitio es una demostración y la persona elige un rol. | Crea una sesión de demostración con exactamente ese rol. | Paso 5 |
| A3 | 3 | La persona rechaza el acceso. | Muestra «Inicio de sesión cancelado». | Paso 1 |
| A4 | 3 | El `state` falta o es distinto. | Muestra «No se pudo verificar el inicio de sesión» y no guarda nada. | Paso 1 |
| A5 | 4 | Falla el intercambio, el perfil o la red, o el proveedor no está configurado. | Muestra el mensaje de ese fallo: el proveedor no completó el inicio de sesión, no se pudo leer el perfil, sin conexión, o inicio de sesión no disponible. | Paso 1 |
| A6 | 5 | La instancia está cifrada y el servicio de claves no responde. | Cierra la sesión y muestra «No se pudo comprobar tu acceso». | Paso 1 |
| A7 | Any | La sesión llega a su fin, o se abre sin sesión una dirección que la necesita. | Termina la sesión con «Tu sesión terminó», o envía a la persona a la pantalla de inicio de sesión y la devuelve después a esa dirección. | Paso 1 o 5 |
| A8 | 2 | Con la sesión iniciada, se abre un enlace personal que no es válido. | Indica que el enlace no es válido, lo retira de la barra de direcciones y ofrece seguir con la sesión abierta o cerrarla. | Paso 5 o 1 |
| A9 | 1 | No hay ningún proveedor configurado y el sitio está cifrado y no es una demostración. | Ofrece el enlace personal como única forma de entrar. | A1 |
| A10 | 2 | La instancia está cifrada sin enlaces personales y la dirección trae uno. | No lee nada con él, lo quita de la barra de direcciones e indica que los enlaces personales están desactivados, o mantiene la sesión abierta. | Paso 1 o 5 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-011 | Cada intento de inicio de sesión lleva un `state` aleatorio que se comprueba una sola vez cuando el proveedor regresa; todos los proveedores salvo Bitbucket Cloud usan además un desafío PKCE. El código de un solo uso no permanece en la barra de direcciones. |
| RN-012 | Una sesión dura como máximo ocho horas (o la vida del token del proveedor si es menor), vive en el almacenamiento de sesión de la pestaña; tras confirmar la identidad solo se conserva un token de GitHub, la clave personal es una clave no extraíble en IndexedDB, y cerrar la sesión borra ambos y revoca el token cuando el proveedor lo permite. |
| RN-013 | Una cuenta es administradora cuando lo indica el servicio de claves o, en una instancia sin cifrado, cuando su cuenta está en `admins` (`login` para github.com, `servidor/usuario` para cualquier otro), comparada por el identificador publicado de la cuenta. Solo administra la cuenta escrita, no las demás cuentas de la misma persona. En una instancia cifrada con `admin_by_link`, un enlace personal también administra cuando el archivo que abre lo indica, algo que la compilación escribe para una persona con alguna cuenta en `admins`. Quien visita una demostración recibe exactamente el rol que eligió. |
| RN-014 | Solo se ofrecen y se publican los proveedores activados y completos. Los proveedores de GitHub y Bitbucket Cloud necesitan la dirección del servicio de inicio de sesión; los de GitLab y Azure DevOps no pueden tenerla; los de Gitea, Forgejo y Codeberg pueden tenerla. |
| RN-028 | Un enlace personal que no se puede abrir nunca sustituye a la sesión abierta, y se informa de que no se ha abierto nada con él. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
