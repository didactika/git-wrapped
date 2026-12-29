---
id: UC-009
name: syncSite
title: Sync the site
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-009 Sync the site — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/syncSite/README.md) | [Analysis](../../../analysis/use-cases/syncSite/README.md) | [Design](../../../design/use-cases/syncSite/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/syncSite/README.md#tests) |

Design: [README](../../../design/use-cases/syncSite/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| SyncPage | view | `packages/web/src/views/admin/SyncPage.tsx:19` |
| dispatchWorkflow | service | `packages/web/src/sync.ts:23` |
| validRepository | service | `packages/web/src/sync.ts:6` |
| repoInfo | build | `packages/cli/src/repoinfo.ts:2` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| pide la rama por defecto y lanza el flujo sobre ella | Step 2 | `packages/web/test/sync.test.ts:19` |
| envía el token solo en la cabecera Authorization y nunca en la dirección ni en el cuerpo | Step 2 | `packages/web/test/sync.test.ts:27` |
| traduce los errores de GitHub a motivos que la web explica | A5 | `packages/web/test/sync.test.ts:37` |
| avisa si no hay red y no deja pasar un repositorio que no es propietario/nombre | A3, A5 | `packages/web/test/sync.test.ts:51` |
| escribe el repositorio y el flujo en config.json para el botón «Sincronizar ahora» | Precondition | `packages/cli/test/pipeline.test.ts:75` |
