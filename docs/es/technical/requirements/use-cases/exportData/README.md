---
id: UC-015
name: exportData
title: Exportar los datos a una base de datos
actor: Administrador,Planificador
package: Publicación
requirement: RF-015
entryPoints: "git-wrapped export"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-015 Exportar los datos a una base de datos

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/exportData/README.md) | [Diseño](../../../design/use-cases/exportData/README.md) | [Implementación](../../../implementation/use-cases/exportData/README.md) | [Pruebas](../../../implementation/use-cases/exportData/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Administrador, Planificador |
| Paquete | Publicación |
| Objetivo | Copiar los datos de la instancia a una base de datos, para que el equipo los analice con sus propias herramientas. |
| Tipo | Secundario, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-015 |
| Entidades del dominio | DataExport, Configuration, Person, Account, ActivityEvent, Statistics |

## Contexto

El sitio es estático y no necesita base de datos. Una instancia que quiera consultar sus datos los escribe en Neo4j, MongoDB, MySQL o PostgreSQL, administrado por el propio equipo.

## Precondiciones

- Una configuración con una sección `analytics` que dé nombre a la instancia.
- Una base de datos, su usuario y las variables con la dirección y la contraseña.

## Postcondiciones

- Éxito: la base de datos contiene, para ese nombre de instancia, exactamente los datos de la recogida actual; nada más de la base de datos ha cambiado.
- Fallo: la orden termina con un mensaje sin credenciales. En PostgreSQL y MySQL permanecen los datos anteriores; en Neo4j y MongoDB la siguiente ejecución completa el estado.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Ejecuta `git-wrapped export --to <motor>`. | Lee la configuración y comprueba el motor, la instancia y la dirección de la base de datos. |
| 2 | — | Recoge los datos, o lee la caché con `--from-cache`, y une las cuentas en personas como hace la compilación. |
| 3 | — | Construye el modelo neutro: entidades con claves estables, sin direcciones de correo. |
| 4 | — | Se conecta, actualiza la estructura de la base de datos y escribe el modelo, quitando lo que ya no corresponde a la instancia. |
| 5 | Lee el resultado. | Imprime el número de registros de cada entidad. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | Se indica `--dry-run`. | Imprime lo que se escribiría, sin dirección ni conexión. | Fin |
| A2 | 1 | La instancia tiene `encrypt: true` y la exportación no está permitida expresamente. | Se detiene antes de recoger. | Fin |
| A3 | 1 | La dirección pide una conexión sin TLS, o sin comprobar el certificado, a un servidor no permitido. | Se detiene antes de recoger. | Fin |
| A4 | 4 | La base de datos tiene tablas, colecciones o nodos con los nombres de la herramienta que ella no creó, o una estructura más reciente. | Se detiene sin escribir. | Fin |
| A5 | 4 | Falla la conexión o una escritura. | Informa del fallo sin credenciales. | Fin |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-022 | La exportación contiene las personas que el sitio publica (`people`, `people_mode`, `exclude`, `visibility`). Nunca se escriben direcciones de correo, y los mensajes de commit solo con `commit_messages: true`. |
| RN-023 | Una exportación solo cambia y borra datos que llevan su nombre de instancia, en estructuras creadas por la herramienta. |
| RN-024 | La conexión usa TLS con el certificado comprobado, salvo hacia el propio equipo y los servidores de `allow_plaintext_to_hosts`. |
| RN-025 | Una instancia con `encrypt: true` solo se exporta con `export_readable_data_of_encrypted_instance: true`. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos de interfaz

![Prototipos de interfaz](./wireframes.svg)
