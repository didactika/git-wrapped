---
id: UC-014
name: installAsApp
title: Instalar como app
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-014 Instalar como app — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/installAsApp/README.md) | [Análisis](../../../analysis/use-cases/installAsApp/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/installAsApp/README.md) | [Pruebas](../../../implementation/use-cases/installAsApp/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/installAsApp/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| PwaLayer, InstallCard, InstallSheet, UpdateToast | vista | `packages/web/src/pwa/Layer.tsx:14` |
| InstallEntry | vista | `packages/web/src/pwa/Layer.tsx:82` |
| installMode, shouldShowCard | política | `packages/web/src/pwa/install.ts:51` |
| startPwa, promptInstall, dismiss | servicio | `packages/web/src/pwa/state.ts:61` |
| registerWorker, applyUpdate | servicio | `packages/web/src/pwa/register.ts:14` |
| watchThemeColor | servicio | `packages/web/src/pwa/themeColor.ts:29` |
| purgePrivateCaches | servicio | `packages/web/src/pwa/purge.ts:8` |
| Service worker | worker | `packages/web/src/pwa/sw.ts:46` |
| strategyFor, isPrivatePath, isStorable | reglas | `packages/core/src/pwa.ts:60` |
| buildManifest, preparePwa, finishPwa | compilación | `packages/cli/src/pwa.ts:46` |

## Secuencia

![Instalar como app](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| `strategyFor` | La petición (método, modo, dirección, Authorization), el alcance y el conjunto de archivos guardados | `bypass`, `navigate`, `shell` o `config` | Ninguno: lo desconocido es `bypass` |
| `installMode` | Agente de usuario, plataforma, puntos táctiles, modo de visualización y si el navegador dio un aviso | `installed`, `prompt`, `ios`, `mac-safari`, `firefox-desktop`, `firefox-android` o `none` | Ninguno |
| `shouldShowCard` | Modo, si la ruta es la portada, primera interacción, respuestas guardadas, hora | verdadero o falso | Ninguno |
| `finishPwa` | La carpeta de salida de una compilación | La versión y la lista de archivos guardados, escritas en `sw.js` | La compilación se detiene si se enumera un archivo de datos o `sw.js` no tiene su marcador |
| `applyUpdate` | — | Activa el worker en espera; la página se recarga una vez | Ninguno |

## Datos que toca

| Dato | Operación |
| --- | --- |
| Cache Storage, una caché por sitio y versión | Crear, sustituir, borrar |
| Clave `git-wrapped:install` de `localStorage` (las respuestas a la invitación) | Leer, escribir |
| `manifest.webmanifest`, `sw.js`, `offline.html`, el `<head>` de `index.html` | Escribir (compilación) |
| `data/config.json` | Leer; se guarda una copia |
