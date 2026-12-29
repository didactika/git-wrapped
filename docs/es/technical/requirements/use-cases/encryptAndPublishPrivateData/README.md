---
id: UC-011
name: encryptAndPublishPrivateData
title: Cifrar y publicar datos privados
actor: Planificador
package: Publicación
requirement: RF-011
entryPoints: "git-wrapped build with encrypt: true and --keys-out"
includes: 
extends: collectAndBuildSite
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-011 Cifrar y publicar datos privados

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/encryptAndPublishPrivateData/README.md) | [Diseño](../../../design/use-cases/encryptAndPublishPrivateData/README.md) | [Implementación](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md) | [Pruebas](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Planificador |
| Paquete | Publicación |
| Objetivo | Publicar el Wrapped de cada persona como un archivo que solo ella puede abrir, y producir las claves que lo entregan. |
| Tipo | Secundario, esencial |
| Nivel | Subfunción |
| Requisito | RF-011 |
| Entidades de dominio | PersonalKey, Wrapped, Person, Configuration |

## Contexto

Cuando los datos no deben poder leerse por quien tenga acceso al sitio, cada persona recibe un archivo cifrado con su propia clave, y el sitio no lista a nadie.

## Precondiciones

- `encrypt: true` en la configuración.
- `WRAPPED_MASTER_KEY` de al menos 256 bits en base64url, o ninguna (se crea una aleatoria, que no se guarda).

## Postcondiciones

- Éxito: El sitio contiene solo archivos `.enc` con nombres que no revelan a quién pertenecen y no nombra a ninguna persona administradora; `keys.json` y `worker-accounts.json` existen fuera del sitio y ninguna clave aparece en la salida.
- Fallo: La compilación se detiene nombrando el problema sin mostrar ninguna clave.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | — | Lee el secreto maestro del entorno (o de un archivo) y comprueba que tiene al menos 256 bits; sin él, crea uno aleatorio. |
| 2 | — | Para cada persona deriva una clave de 256 bits con HKDF-SHA-256 a partir del secreto maestro y del identificador, y nombra el archivo con un hash del identificador y del secreto maestro. |
| 3 | — | Cifra el archivo de Wrapped con AES-GCM y un vector aleatorio nuevo de 96 bits, ligado al nombre del archivo, y lo escribe como `data/people/<archivo>.enc`. Con `admin_by_link: true`, el contenido del archivo de una persona con una cuenta en `admins` lleva también el rol de administración. Escribe `data/admin/`: un archivo del mismo tamaño por persona (legible solo con la clave de quien administra, con el estado de las credenciales y una clave de datos), y `site.enc` y `stats.enc`, cifrados con esa clave de datos, con el índice, el resumen, la configuración y las cifras para las vistas previas. Quien administra sin tener un Wrapped recibe un archivo y una clave propios. |
| 4 | — | No escribe `index.json` ni `summary.json`, y escribe una lista vacía de administradores en `config.json`; avisa cuando hay `admins` sin `auth.key_proxy` y nadie administra con un enlace personal. Con `admin_by_link: true`, nombra en el registro a las personas cuyo enlace también administra. |
| 5 | — | Con `--keys-out`, escribe `keys.json` (archivo, clave y enlace personal de cada persona) y, junto a él, `worker-accounts.json` (clave de cuenta a archivo, clave, indicador de administración e identificador numérico, o solo el indicador y el identificador para una persona administradora sin Wrapped; una cuenta cuyo identificador se desconoce o ha cambiado queda fuera), ambos fuera del sitio y legibles solo por su propietario. El secreto maestro no se escribe en ninguno. |
| 6 | — | Busca en la salida el secreto maestro y las claves personales, además de los demás secretos. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | El secreto maestro no es base64url o tiene menos de 256 bits. | Se detiene indicando qué falla, sin el valor. | Fin |
| A2 | 5 | `--keys-out` está dentro de la carpeta del sitio. | Se detiene: el archivo se publicaría. | Fin |
| A3 | 5 | No se indica `--keys-out`. | No se escribe archivo de claves ni de cuentas; con un secreto maestro aleatorio las claves se pierden. | Paso 6 |
| A4 | 5 | Un proveedor sigue sin dar, después de los reintentos, el identificador numérico de una cuenta sin `id`, en una instancia con `auth.key_proxy`. | No pregunta nada más a ese servidor y se detiene nombrando las cuentas; no se escribe el archivo de cuentas. Sin `auth.key_proxy` no espera a un límite de uso, las deja fuera, lo indica en un solo aviso y sigue. | Fin |
| A5 | 5 | El proveedor no encuentra un nombre de usuario. | La cuenta queda fuera de `worker-accounts.json` y el registro la nombra. | Paso 6 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-002 | El identificador de una persona se usa como nombre de archivo: letras, cifras, punto, guion y guion bajo, como máximo 64 caracteres, sin empezar por punto ni guion. Un identificador repetido detiene la compilación. |
| RN-009 | Datos cifrados: la clave de cada persona se deriva con HKDF-SHA-256 de un secreto maestro de al menos 256 bits y del identificador de la persona; cada archivo usa AES-GCM con un vector aleatorio nuevo de 96 bits y queda ligado a su nombre; cualquier fallo muestra el mismo mensaje. |
| RN-010 | El archivo de claves, el de cuentas y la caché deben estar fuera de la carpeta del sitio, y la compilación falla cuando el sitio terminado contiene el valor de un secreto. |
| RN-039 | Con `personal_links: false` no se escribe ningún enlace personal, y las claves y los nombres de archivo se derivan aparte de los de un sitio con enlaces, de modo que un enlace anterior no abre nada de la publicación nueva. Se rechaza en una instancia cifrada sin un proveedor de acceso visible y un servicio de claves, y junto con `admin_by_link`. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
