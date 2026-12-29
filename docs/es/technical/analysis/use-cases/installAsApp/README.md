---
id: UC-014
name: installAsApp
title: Instalar como app
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-014 Instalar como app — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/installAsApp/README.md) | **Análisis** | [Diseño](../../../design/use-cases/installAsApp/README.md) | [Implementación](../../../implementation/use-cases/installAsApp/README.md) | [Pruebas](../../../implementation/use-cases/installAsApp/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/installAsApp/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| InstallCard | boundary | La invitación en la portada: Instalar (o Cómo instalar), Ahora no y No volver a mostrar. |
| InstallEntry | boundary | La entrada fija **Instalar app** de la barra superior, mientras la aplicación pueda instalarse. |
| InstallPolicy | control | Decide qué puede ofrecer el navegador (aviso, pasos o un mensaje) y cuándo se muestra la tarjeta, a partir del navegador, la ruta, la primera interacción y las respuestas guardadas. |
| ShellKeeper | control | El service worker: guarda los archivos estáticos de la compilación, responde con ellos a las cargas de página y consulta primero la red para la configuración pública. |
| Configuration | entity | La configuración pública (`data/config.json`) es el único archivo de datos que se guarda. |
| Session | entity | Solo se invita a una persona con sesión y en la portada; al cerrar sesión se elimina de las cachés lo que la sesión dejó. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

La invitación y el worker no dependen uno del otro: el worker hace que el sitio sea instalable y rápido, y la política decide cuándo invitar. Lo que el worker puede guardar lo decide un único conjunto de reglas puras que comparten el worker, la limpieza al cerrar sesión y la compilación, de modo que una ruta privada nunca la enumera la compilación, ni la guarda el worker, ni queda tras cerrar sesión.
