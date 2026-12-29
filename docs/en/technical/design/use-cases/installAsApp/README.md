---
id: UC-014
name: installAsApp
title: Install as an app
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-014 Install as an app — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/installAsApp/README.md) | [Analysis](../../../analysis/use-cases/installAsApp/README.md) | **Design** | [Implementation](../../../implementation/use-cases/installAsApp/README.md) | [Tests](../../../implementation/use-cases/installAsApp/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/installAsApp/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| PwaLayer, InstallCard, InstallSheet, UpdateToast | view | `packages/web/src/pwa/Layer.tsx:14` |
| InstallEntry | view | `packages/web/src/pwa/Layer.tsx:82` |
| installMode, shouldShowCard | policy | `packages/web/src/pwa/install.ts:51` |
| startPwa, promptInstall, dismiss | service | `packages/web/src/pwa/state.ts:61` |
| registerWorker, applyUpdate | service | `packages/web/src/pwa/register.ts:14` |
| watchThemeColor | service | `packages/web/src/pwa/themeColor.ts:29` |
| purgePrivateCaches | service | `packages/web/src/pwa/purge.ts:8` |
| Service worker | worker | `packages/web/src/pwa/sw.ts:46` |
| strategyFor, isPrivatePath, isStorable | rules | `packages/core/src/pwa.ts:60` |
| buildManifest, preparePwa, finishPwa | build | `packages/cli/src/pwa.ts:46` |

## Sequence

![Install as an app](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| `strategyFor` | The request (method, mode, address, Authorization), the scope and the set of stored files | `bypass`, `navigate`, `shell` or `config` | None: anything unknown is `bypass` |
| `installMode` | User agent, platform, touch points, display mode and whether the browser gave a prompt | `installed`, `prompt`, `ios`, `mac-safari`, `firefox-desktop`, `firefox-android` or `none` | None |
| `shouldShowCard` | Mode, whether the route is the cover, first interaction, answers kept, time | true or false | None |
| `finishPwa` | The output folder of a build | The version and the list of stored files, written into `sw.js` | The build stops if a data file is listed or `sw.js` lacks its marker |
| `applyUpdate` | — | Activates the waiting worker; the page reloads once | None |

## Data touched

| Data | Operation |
| --- | --- |
| Cache Storage, one cache per site and version | Create, replace, delete |
| `localStorage` key `git-wrapped:install` (the answers to the invitation) | Read, write |
| `manifest.webmanifest`, `sw.js`, `offline.html`, the `<head>` of `index.html` | Write (build) |
| `data/config.json` | Read; a copy is kept |
