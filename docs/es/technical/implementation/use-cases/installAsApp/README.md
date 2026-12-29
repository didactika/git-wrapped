---
id: UC-014
name: installAsApp
title: Instalar como app
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-014 Instalar como app — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/installAsApp/README.md) | [Análisis](../../../analysis/use-cases/installAsApp/README.md) | [Diseño](../../../design/use-cases/installAsApp/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/installAsApp/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/installAsApp/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| PwaLayer | vista | `packages/web/src/pwa/Layer.tsx:14` |
| InstallEntry | vista | `packages/web/src/pwa/Layer.tsx:82` |
| installMode | política | `packages/web/src/pwa/install.ts:51` |
| shouldShowCard | política | `packages/web/src/pwa/install.ts:104` |
| startPwa | servicio | `packages/web/src/pwa/state.ts:61` |
| registerWorker | servicio | `packages/web/src/pwa/register.ts:14` |
| precache, navigate, shell, config | worker | `packages/web/src/pwa/sw.ts:46` |
| strategyFor | reglas | `packages/core/src/pwa.ts:60` |
| buildManifest | compilación | `packages/cli/src/pwa.ts:46` |
| finishPwa | compilación | `packages/cli/src/pwa.ts:198` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| el esqueleto se sirve de la caché y la configuración va primero a la red | Paso 4, RN-019 | `packages/core/test/pwa.test.ts:42` |
| no toca los datos personales ni los cifrados | RN-019 | `packages/core/test/pwa.test.ts:54` |
| funciona bajo una ruta (la demostración Team vive en /team/) | Paso 4 | `packages/core/test/pwa.test.ts:68` |
| en la portada, tras la primera interacción y sin descartes | Paso 1, RN-020 | `packages/web/test/install.test.ts:74` |
| «Ahora no» la oculta unos días y vuelve después | A1 | `packages/web/test/install.test.ts:77` |
| «No volver a mostrar» es definitivo | A2 | `packages/web/test/install.test.ts:84` |
| en iPhone y iPad se enseñan los pasos, sea cual sea el navegador | A3 | `packages/web/test/install.test.ts:45` |
| Safari en Mac, Firefox en Android y Firefox en el ordenador tienen su mensaje | A3, A4 | `packages/web/test/install.test.ts:50` |
| ya instalada: no se ofrece nada, ni siquiera con el aviso del navegador guardado | A5 | `packages/web/test/install.test.ts:61` |
| una instancia cifrada nunca guarda los archivos .enc ni los datos | RN-019 | `packages/cli/test/pwa.test.ts:159` |
| es válido según el esquema, también con un título largo o con símbolos | Manifiesto | `packages/cli/test/pwa.test.ts:37` |
| De extremo a extremo en Chromium (`scripts/pwa-e2e.mjs`): manifiesto instalable, el worker controla la página, esqueleto sin conexión, ningún dato personal en Cache Storage, actualización, flujos de la invitación, `/team/` | Pasos 1 a 4, A1 a A7 | `scripts/pwa-e2e.mjs:106` |
