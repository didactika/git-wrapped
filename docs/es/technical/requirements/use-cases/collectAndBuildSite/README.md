---
id: UC-010
name: collectAndBuildSite
title: Recoger los datos y construir el sitio
actor: Planificador
package: Publicación
requirement: RF-010, RF-019
entryPoints: "git-wrapped collect, git-wrapped build, git-wrapped demo, action.yml, deploy/sync.sh"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-010 Recoger los datos y construir el sitio

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/collectAndBuildSite/README.md) | [Diseño](../../../design/use-cases/collectAndBuildSite/README.md) | [Implementación](../../../implementation/use-cases/collectAndBuildSite/README.md) | [Pruebas](../../../implementation/use-cases/collectAndBuildSite/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Planificador |
| Paquete | Publicación |
| Objetivo | Leer las fuentes, calcular el Wrapped de cada persona y escribir el sitio estático, listo para publicar. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-010 |
| Entidades de dominio | Configuration, Source, Account, Person, ActivityEvent, Wrapped, RulePack, ModuleData |

## Contexto

El sitio es estático, de modo que todo lo que ve una persona visitante se calcula de antemano, en un entorno que guarda las credenciales: una GitHub Action, un contenedor que se repite según un calendario, un CronJob o una línea de órdenes.

## Precondiciones

- Un `config/wrapped.yml` válido y una credencial de solo lectura para cada fuente (token o GitHub App), o un repositorio local.

## Postcondiciones

- Éxito: La carpeta de salida contiene el sitio, los datos y las cabeceras, y ningún secreto. Cuando una fuente pide una credencial, el sitio contiene el estado de cada una, cifrado para las personas administradoras en una instancia cifrada.
- Fallo: La compilación se detiene con un mensaje que nombra el problema, sin el valor de ningún secreto, y no se publica nada; el sitio anterior se mantiene.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Inicia la compilación. | Lee la configuración (1 MiB como máximo), la valida con el esquema y carga el archivo de reglas y los módulos desde dentro del directorio de trabajo. |
| 2 | — | Recoge los eventos de cada fuente: organizaciones de GitHub con un token o con el token de instalación de una GitHub App; cada una de las demás plataformas del catálogo con su token (grupos de GitLab, espacios y proyectos de Bitbucket, organizaciones de Gitea y sus derivados, proyectos de Azure DevOps, usuarios de SourceHut, proyectos de Gerrit); un repositorio local, o uno remoto clonado en una carpeta temporal sin hooks y borrado después; aplicando visibilidad, archivados, forks, inclusión y exclusión. |
| 3 | — | Une las cuentas en personas, descarta las excluidas, añade la persona ficticia si `demo_user` está activo, determina los periodos que ofrece el sitio y ejecuta los proveedores de datos de los módulos una vez por cada periodo. |
| 4 | — | Para cada persona y periodo calcula las estadísticas, el arquetipo y las insignias, y escribe los archivos de la persona (véase [encryptAndPublishPrivateData](../encryptAndPublishPrivateData/README.md) cuando el cifrado está activo). |
| 5 | — | Escribe `data/config.json`, `data/index.json` y `data/summary.json`, copia la aplicación web, aplica la política de seguridad de contenido y escribe `_headers`. |
| 6 | — | Busca en la salida los valores de los secretos y, si no hay ninguno, termina; el planificador publica la carpeta. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | La configuración o el archivo de reglas o un módulo no es válido, es demasiado grande o está fuera de las carpetas permitidas. | Se detiene con el nombre del campo o del archivo. | Fin |
| A2 | 2 | La variable del token está vacía y no hay credenciales de GitHub App. | Se detiene indicando qué variable falta. | Fin |
| A3 | 2 | No se puede asignar un autor de GitLab a una sola cuenta sin ambigüedad. | Lo enumera en el registro con los correos abreviados y continúa. | Paso 3 |
| A8 | 2 | Un repositorio está vacío, o una de sus funciones está desactivada o no permitida, o se alcanza un límite. | Omite el dato, continúa y lo resume al final del registro. | Paso 3 |
| A9 | 2 | Un fallo persiste tras los reintentos, la credencial no es válida o no permite leer los commits de ningún repositorio de una fuente. | Se detiene e indica el repositorio y lo que se estaba leyendo; no se escribe ningún sitio. | Fin |
| A4 | 4 | Una persona no tiene actividad en ninguno de los periodos. | No recibe archivo. | Paso 5 |
| A5 | 3 | Dos personas tienen el mismo identificador o un identificador no es seguro. | Se detiene nombrando el identificador. | Fin |
| A6 | 6 | Se encuentra el valor de un secreto en la salida, o el archivo de claves o la caché están dentro del sitio. | Se detiene sin repetir el valor; no se publica nada. | Fin |
| A7 | Any | La sincronización programada falla. | Mantiene el sitio anterior y reintenta tras el intervalo de reintento. | Paso 1 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-001 | Una persona se reconoce por su nombre de usuario en cada plataforma, nunca por su correo; un repositorio git sin plataforma, que no tiene otro dato, identifica a sus autores por el correo. No se publica ninguna dirección de correo. Las cuentas de una persona en varias plataformas o instancias se unen mediante la lista `people`. |
| RN-002 | El identificador de una persona se usa como nombre de archivo: letras, cifras, punto, guion y guion bajo, como máximo 64 caracteres, sin empezar por punto ni guion. Un identificador repetido detiene la compilación. |
| RN-006 | Con un periodo de año natural y `history: all`, se crea un Wrapped para cada uno de los últimos doce años con actividad. Un año sin actividad no se ofrece, y una persona sin actividad en ningún periodo no recibe archivo. |
| RN-026 | Con un periodo de año natural y sin año en la configuración, el año que acaba de terminar sigue siendo el actual hasta el día de `period.rollover` (1 de febrero de forma predeterminada) del año siguiente, contado en la zona horaria de la configuración. |
| RN-027 | Los datos que aporta un módulo llegan únicamente al Wrapped del periodo para el que los devolvió su proveedor. |
| RN-007 | Los mensajes de commit nunca se publican como texto y las direcciones de correo nunca se publican. |
| RN-008 | Con `visibility: public` solo se leen repositorios públicos. |
| RN-032 | Un commit sin usuario se asigna solo con datos inequívocos: un alias o un correo configurado, una dirección privada de la instancia, el correo de un miembro o un nombre que sea de una sola cuenta. Nunca por la parte local de un correo. |
| RN-033 | Ningún Wrapped se publica a medias sin aviso: una función desactivada o no permitida en un repositorio se omite y se resume, y cualquier otro fallo de lectura detiene la compilación. |
| RN-034 | Con `visibility: all` y sin cifrado, la configuración debe confirmar la publicación de datos privados con `publish_private_data_unencrypted`. |
| RN-035 | Cada dato se cuenta por su propia fecha en la zona horaria configurada: un pull request abierto por su creación, uno fusionado por su fusión y una revisión por su fecha. Un commit repetido en una bifurcación cuenta una vez, en el original. |
| RN-010 | El archivo de claves, el de cuentas y la caché deben estar fuera de la carpeta del sitio, y la compilación falla cuando el sitio terminado contiene el valor de un secreto. |
| RN-018 | Una sincronización programada escribe cada compilación en su propia carpeta y la publica con un cambio atómico; cuando una compilación falla se mantiene el sitio anterior. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
