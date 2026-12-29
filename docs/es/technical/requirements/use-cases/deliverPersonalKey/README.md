---
id: UC-012
name: deliverPersonalKey
title: Entregar mi clave personal
actor: Persona
package: Acceso
requirement: RF-013
entryPoints: "POST /key (sign-in service)"
includes: 
extends: signIn
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-012 Entregar mi clave personal

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/deliverPersonalKey/README.md) | [Diseño](../../../design/use-cases/deliverPersonalKey/README.md) | [Implementación](../../../implementation/use-cases/deliverPersonalKey/README.md) | [Pruebas](../../../implementation/use-cases/deliverPersonalKey/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Persona |
| Paquete | Acceso |
| Objetivo | Dar a una persona que ha iniciado sesión el archivo y la clave de su Wrapped cifrado, y de nadie más. |
| Tipo | Secundario, esencial |
| Nivel | Subfunción |
| Requisito | RF-013 |
| Entidades de dominio | PersonalKey, Session, Account |

## Contexto

En una instancia cifrada el sitio no puede mostrar nada sin una clave. El servicio de inicio de sesión guarda las claves de cada cuenta y entrega cada una solo a su propietaria.

## Precondiciones

- La instancia está cifrada y `auth.key_proxy` está establecido.
- La sesión procede de un proveedor de inicio de sesión y el servicio tiene `ACCOUNTS`.

## Postcondiciones

- Éxito: El navegador guarda el archivo y la clave (y la marca de administración), y el archivo cifrado se descarga y se descifra en el navegador.
- Fallo: No se entrega nada; la persona ve que la cuenta no es miembro, o que no se pudo comprobar su acceso.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | — | Tras el inicio de sesión, pide al servicio `POST /key` con el token del proveedor en la cabecera `Authorization` y, en el cuerpo, el proveedor (y su servidor, cuando lo tiene) y, en Gitea, Forgejo, Codeberg y Bitbucket Cloud, la firma recibida en el canje. |
| 2 | — | El servicio comprueba el origen, el límite de ritmo y el tamaño del cuerpo, y lee `ACCOUNTS`, o sus partes cuando `ACCOUNTS_PARTS` está definido. |
| 3 | — | Pregunta al proveedor quién es el propietario del token: GitHub, aceptando solo tokens emitidos a su propia App; GitLab, solo para los servidores que permite y solo tokens emitidos a la aplicación configurada para el servidor; Azure DevOps, solo tokens emitidos a su aplicación en un directorio permitido; Gitea, Forgejo, Codeberg y Bitbucket Cloud, solo tokens con la firma de un canje hecho por el servicio. |
| 4 | — | Busca la cuenta (`github:<login>` o `<plataforma>:<servidor>:<login>`, en minúsculas; Forgejo y Codeberg cuentan como Gitea; Bitbucket Cloud usa el `account_id` como login y Azure DevOps usa `azure-devops:<tid>:<oid>`); en GitHub, GitLab y la familia de Gitea exige además que coincida el identificador numérico de la cuenta; y responde `{ file, key, admin }`, o `{ admin: true }` a una persona administradora sin Wrapped. |
| 5 | — | Para una persona administradora sin Wrapped, conserva solo el rol y abre el área de administración. En otro caso, comprueba que el nombre de archivo es seguro, guarda la clave como clave no extraíble en IndexedDB y el resto del acceso en la sesión, descarga `data/people/<archivo>.enc` y lo descifra con la clave y el nombre del archivo. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 4 | La cuenta no está en `ACCOUNTS`, o su identificador difiere o falta. | Responde 404 sin revelar otras entradas; el sitio muestra «Esta cuenta no es miembro». | Fin |
| A2 | 3 | El token falta, se rechaza o es de otra aplicación. | Responde 401 sin llamar al proveedor cuando la cabecera está mal formada. | Fin |
| A3 | 2 | El origen no está permitido. | Responde 403 antes que nada. | Fin |
| A4 | 2 | Demasiadas peticiones desde una dirección. | Responde 429 con `Retry-After`. | Fin |
| A5 | 2 | `ACCOUNTS`, o una de sus partes declaradas, falta o está dañado, o faltan las credenciales de la GitHub App. | Responde 501 y no filtra nada. | Fin |
| A6 | 3 | El proveedor es inalcanzable o responde algo inesperado, o el servidor de GitLab no está permitido. | Responde 502 o 400; el sitio muestra «No se pudo comprobar tu acceso». | Fin |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-009 | Datos cifrados: la clave de cada persona se deriva con HKDF-SHA-256 de un secreto maestro de al menos 256 bits y del identificador de la persona; cada archivo usa AES-GCM con un vector aleatorio nuevo de 96 bits y queda ligado a su nombre; cualquier fallo muestra el mismo mensaje. |
| RN-015 | El servicio de claves entrega un archivo y una clave solo a la cuenta que el proveedor indica como propietaria del token, solo a orígenes permitidos, con un límite de ritmo por dirección y solo para tokens emitidos a la aplicación configurada. Una persona nunca se identifica por un valor que pueda editar libremente, como un apodo o una dirección de correo. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
