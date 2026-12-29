---
id: UC-010
name: collectAndBuildSite
title: Collect the data and build the site
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-010 Collect the data and build the site — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/collectAndBuildSite/README.md) | [Analysis](../../../analysis/use-cases/collectAndBuildSite/README.md) | [Design](../../../design/use-cases/collectAndBuildSite/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/collectAndBuildSite/README.md#tests) |

Design: [README](../../../design/use-cases/collectAndBuildSite/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| cli | command | `packages/cli/src/cli.ts:49` |
| buildFromConfig | pipeline | `packages/cli/src/pipeline.ts:325` |
| collectDataset | pipeline | `packages/cli/src/pipeline.ts:41` |
| writeSite | pipeline | `packages/cli/src/pipeline.ts:220` |
| bundlesFor | pipeline | `packages/cli/src/pipeline.ts:204` |
| loadPack | pipeline | `packages/cli/src/pipeline.ts:79` |
| loadModules, runProviders | pipeline | `packages/cli/src/modules.ts:174` |
| periodsFor, attachModuleData | pipeline | `packages/cli/src/pipeline.ts:95` |
| installationToken | credentials | `packages/cli/src/apptoken.ts:29` |
| collectGitLabGroups | collector | `packages/collect/src/gitlab.ts:43` |
| collectLocalGit | collector | `packages/collect/src/git.ts:16` |
| buildDemo | pipeline | `packages/cli/src/pipeline.ts:361` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| lee el repositorio, une alias y escribe el sitio | Main flow | `packages/cli/test/pipeline.test.ts:46` |
| atribuye commits por miembros y alias y registra los que no encajan | A3 | `packages/collect/test/collect.test.ts:55` |
| adds data, screens, rules and its own script and styles to the site | Step 3 | `packages/cli/test/modules.test.ts:50` |
| gives the data of each period to that period and to no other | Step 3, RN-027 | `packages/cli/test/modules.test.ts:101` |
| aplica las insignias y arquetipos propios del archivo de reglas | Step 1, step 4 | `packages/cli/test/pipeline.test.ts:137` |
| firma un JWT RS256 válido de 9 minutos con el identificador de la App | Step 2 | `packages/cli/test/apptoken.test.ts:12` |
| sin token ni App, el error lo explica; con App, la lectura usa el token de instalación | A2 | `packages/cli/test/apptoken.test.ts:47` |
| el id de una persona no puede escribir fuera de data/people | A5 | `packages/cli/test/harden.test.ts:160` |
| un token que acaba en los datos detiene la publicación | A6 | `packages/cli/test/harden.test.ts:184` |
| el archivo de claves y la caché no pueden quedar dentro del sitio | A6 | `packages/cli/test/harden.test.ts:170` |
| las rutas de reglas y de módulos no salen del directorio de la configuración ni del de trabajo | A1 | `packages/cli/test/harden.test.ts:123` |
