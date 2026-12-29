---
id: UC-014
name: installAsApp
title: Install as an app
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-014 Install as an app — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/installAsApp/README.md) | [Analysis](../../../analysis/use-cases/installAsApp/README.md) | [Design](../../../design/use-cases/installAsApp/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/installAsApp/README.md#tests) |

Design: [README](../../../design/use-cases/installAsApp/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| PwaLayer | view | `packages/web/src/pwa/Layer.tsx:14` |
| InstallEntry | view | `packages/web/src/pwa/Layer.tsx:82` |
| installMode | policy | `packages/web/src/pwa/install.ts:51` |
| shouldShowCard | policy | `packages/web/src/pwa/install.ts:104` |
| startPwa | service | `packages/web/src/pwa/state.ts:61` |
| registerWorker | service | `packages/web/src/pwa/register.ts:14` |
| precache, navigate, shell, config | worker | `packages/web/src/pwa/sw.ts:46` |
| strategyFor | rules | `packages/core/src/pwa.ts:60` |
| buildManifest | build | `packages/cli/src/pwa.ts:46` |
| finishPwa | build | `packages/cli/src/pwa.ts:198` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| el esqueleto se sirve de la caché y la configuración va primero a la red | Step 4, RN-019 | `packages/core/test/pwa.test.ts:42` |
| no toca los datos personales ni los cifrados | RN-019 | `packages/core/test/pwa.test.ts:54` |
| funciona bajo una ruta (la demostración Team vive en /team/) | Step 4 | `packages/core/test/pwa.test.ts:68` |
| en la portada, tras la primera interacción y sin descartes | Step 1, RN-020 | `packages/web/test/install.test.ts:74` |
| «Ahora no» la oculta unos días y vuelve después | A1 | `packages/web/test/install.test.ts:77` |
| «No volver a mostrar» es definitivo | A2 | `packages/web/test/install.test.ts:84` |
| en iPhone y iPad se enseñan los pasos, sea cual sea el navegador | A3 | `packages/web/test/install.test.ts:45` |
| Safari en Mac, Firefox en Android y Firefox en el ordenador tienen su mensaje | A3, A4 | `packages/web/test/install.test.ts:50` |
| ya instalada: no se ofrece nada, ni siquiera con el aviso del navegador guardado | A5 | `packages/web/test/install.test.ts:61` |
| una instancia cifrada nunca guarda los archivos .enc ni los datos | RN-019 | `packages/cli/test/pwa.test.ts:159` |
| es válido según el esquema, también con un título largo o con símbolos | Manifest | `packages/cli/test/pwa.test.ts:37` |
| End-to-end in Chromium (`scripts/pwa-e2e.mjs`): installable manifest, worker controls the page, shell offline, no personal data in Cache Storage, update flow, invitation flows, `/team/` | Steps 1 to 4, A1 to A7 | `scripts/pwa-e2e.mjs:106` |
