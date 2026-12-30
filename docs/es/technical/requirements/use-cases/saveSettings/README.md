---
id: UC-022
name: saveSettings
title: Guardar los ajustes
actor: Administrador
package: Administración
requirement: RF-023
entryPoints: "POST /admin/settings"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-022 Guardar los ajustes

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/saveSettings/README.md) | [Diseño](../../../design/use-cases/saveSettings/README.md) | [Implementación](../../../implementation/use-cases/saveSettings/README.md) | [Pruebas](../../../implementation/use-cases/saveSettings/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Administrador |
| Paquete | Administración |
| Objetivo | Guardar lo que edita una persona administradora, con su historial. |
| Tipo | Primario, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-023 |
| Entidades del dominio | Configuration |

## Contexto

Una instancia con almacén de ajustes conserva la parte editable de su configuración en un repositorio privado, una carpeta o una base de datos. La administración guarda allí cada cambio a través del servicio de inicio de sesión.

## Precondiciones

- El almacén está configurado y contiene sus primeros ajustes.
- La persona administradora inició sesión con GitHub o GitLab.

## Postcondiciones

- Éxito: el almacén contiene una nueva revisión con el cambio y el sitio se publica de nuevo.
- Fallo: no se escribe nada y el cambio permanece en la página.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Cambia un valor en la administración. | Espera un instante y envía las operaciones con la versión que está a la vista. |
| 2 | — | Verifica la cuenta y que es de administración. |
| 3 | — | Aplica las operaciones y comprueba el resultado en su conjunto. |
| 4 | — | Escribe una revisión (un commit en un repositorio) y responde con la nueva versión. |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 2 | La cuenta no es de administración. | Lo rechaza sin leer el almacén. | Fin |
| A2 | 3 | El cambio afecta a quién puede ver qué y no está confirmado, o el inicio de sesión tiene más de diez minutos. | Pide la confirmación o un nuevo inicio de sesión. | Paso 1 |
| A3 | 3 | No quedaría ninguna persona administradora que pueda iniciar sesión, o el resultado no es válido. | Lo rechaza. | Fin |
| A4 | 4 | Entretanto se guardó otra cosa. | Responde con los ajustes más recientes; la persona administradora conserva o descarta sus cambios. | Paso 1 |
| A5 | 1 | La persona administradora restaura una entrada del historial. | Guarda de nuevo ese contenido como el más reciente, tras las comprobaciones de los pasos 2 y 3. | Paso 4 |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-043 | Solo lee o guarda una persona administradora del servicio de inicio de sesión, reconocida por su identificador numérico y nombrada en los ajustes cuando estos indican quién administra; solo se aceptan las claves editables y un guardado indica la versión sobre la que se hizo. |
| RN-044 | Un cambio de personas administradoras o de cuentas exige una confirmación y un inicio de sesión de los últimos diez minutos, y siempre deja una persona administradora que pueda iniciar sesión. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Prototipos

![Prototipos](./wireframes.svg)
