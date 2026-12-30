---
id: UC-014
name: installAsApp
title: Instalar como app
actor: Persona
package: Acceso
requirement: RF-014
entryPoints: "#/home (tarjeta de invitación), barra superior (Instalar app)"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-014 Instalar como app

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../use-case-overview.svg) | **Requisitos** | [Análisis](../../../analysis/use-cases/installAsApp/README.md) | [Diseño](../../../design/use-cases/installAsApp/README.md) | [Implementación](../../../implementation/use-cases/installAsApp/README.md) | [Pruebas](../../../implementation/use-cases/installAsApp/README.md#pruebas) |

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Persona |
| Paquete | Acceso |
| Objetivo | Instalar el sitio como aplicación desde el navegador y seguir abriéndolo en su propia ventana, con los archivos estáticos del sitio guardados en el dispositivo y sin datos personales. |
| Tipo | Principal, esencial |
| Nivel | Objetivo de usuario |
| Requisito | RF-014 |
| Entidades de dominio | Session, Configuration |

## Contexto

El sitio es una página estática que las personas abren muchas veces al año. Instalado como aplicación se abre en su propia ventana, desde un icono, y arranca con los archivos guardados en el dispositivo. La invitación se ofrece donde no estorba, y lo que el dispositivo conserva se limita a los archivos estáticos del sitio.

## Precondiciones

- El sitio se sirve por HTTPS (o desde localhost) y el navegador admite aplicaciones web.
- El sitio no se está ejecutando ya como aplicación instalada.

## Postcondiciones

- Éxito: La aplicación queda instalada; se abre en su propia ventana con los archivos guardados; los controles de instalación se ocultan.
- Fallo: La persona sigue usando el sitio en el navegador; la invitación queda oculta siete días o de forma definitiva, y la entrada de la barra superior permanece.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Inicia sesión y toca la página. | Ha registrado el service worker, que guardó los archivos estáticos del sitio, y ha conservado el aviso de instalación del navegador. Tras la primera interacción muestra la tarjeta de invitación en la portada. |
| 2 | Selecciona **Instalar**. | Entrega a la persona el aviso de instalación del navegador. |
| 3 | Confirma en la ventana del navegador. | El navegador instala la aplicación; la página oculta la tarjeta y la entrada. |
| 4 | Abre la aplicación más tarde. | La arranca con los archivos guardados, consulta primero la red para la configuración pública y muestra el aviso de falta de conexión si no la hay. |

## Flujos alternativos

| ID | Parte del paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | La persona selecciona **Ahora no** (o pulsa Escape). | La tarjeta se oculta siete días; la respuesta se guarda en el almacenamiento local del navegador. | Paso 1 |
| A2 | 1 | La persona selecciona **No volver a mostrar**. | La tarjeta no vuelve; la entrada de la barra superior permanece. | Paso 1 |
| A3 | 1 | El navegador no da aviso y es Safari en iPhone o iPad, Safari en Mac o Firefox en Android. | La tarjeta ofrece **Cómo instalar** y abre una hoja con los pasos (dibujados para iPhone y iPad). | Fin |
| A4 | 1 | El navegador es Firefox en un ordenador. | No hay tarjeta; la entrada de la barra superior abre un mensaje que indica que este navegador no instala aplicaciones web. | Fin |
| A5 | 1 | La página ya se ejecuta como aplicación, o la aplicación se instala entretanto. | No se muestra ningún control de instalación. | Fin |
| A6 | 4 | No hay conexión. | La página se abre con los archivos y la configuración pública guardados; los datos personales y el acceso no están disponibles y el aviso lo indica. Si falta la página guardada, el navegador muestra la página sin conexión. | Fin |
| A7 | 4 | Se ha publicado una versión nueva del sitio. | La página muestra **Hay una versión nueva** con **Actualizar**. Nada se recarga por sí solo; al elegir **Actualizar** se activa el worker nuevo, se recarga una vez y se borran los archivos de la versión anterior. | Fin |

## Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-019 | El service worker guarda solo los archivos estáticos enumerados cuando se compiló el sitio y la configuración pública. Los datos personales, los archivos cifrados, el índice y el resumen, las respuestas de acceso y de claves, otros orígenes y las peticiones con cabecera `Authorization` no se guardan nunca. |
| RN-042 | La invitación aparece solo en la portada de una persona con sesión, tras la primera interacción, nunca en la pantalla de acceso ni dentro de la historia, y no cuando la página ya se ejecuta como aplicación. |
| RN-021 | Una versión nueva del sitio nunca sustituye por sí sola a la que está en marcha: espera a que la persona decida actualizar. |

## Especificación

Fuente de verdad del comportamiento: [specification.puml](./specification.puml)

![Especificación](./specification.svg)

## Bocetos de pantalla

![Bocetos de pantalla](./wireframes.svg)
