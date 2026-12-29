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
| credentialValue | service | `packages/core/src/credentials.ts:30` |
| credentialReport | service | `packages/cli/src/credentials.ts` |
| buildFromConfig | pipeline | `packages/cli/src/pipeline.ts:418` |
| collectDataset | pipeline | `packages/cli/src/pipeline.ts:59` |
| writeSite | pipeline | `packages/cli/src/pipeline.ts:307` |
| bundlesFor | pipeline | `packages/cli/src/pipeline.ts:291` |
| loadPack | pipeline | `packages/cli/src/pipeline.ts:154` |
| loadModules, runProviders | pipeline | `packages/cli/src/modules.ts:174` |
| periodsFor, attachModuleData | pipeline | `packages/cli/src/pipeline.ts:170` |
| installationAccess | credentials | `packages/cli/src/apptoken.ts:41` |
| renewableToken | credentials | `packages/collect/src/token.ts:15` |
| collectGitLabGroups | collector | `packages/collect/src/gitlab.ts:172` |
| collectLocalGit | collector | `packages/collect/src/git.ts:16` |
| collectGitHubOrg | collector | `packages/collect/src/github.ts:265` |
| attempt, mapLimit | collector | `packages/collect/src/common.ts:31` |
| noticeSummary | pipeline | `packages/cli/src/pipeline.ts:127` |
| buildDemo | pipeline | `packages/cli/src/pipeline.ts:480` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| lee el repositorio, une alias y escribe el sitio | Main flow | `packages/cli/test/pipeline.test.ts:40` |
| atribuye commits por miembros y alias y registra los que no encajan | A3 | `packages/collect/test/collect.test.ts:55` |
| adds data, screens, rules and its own script and styles to the site | Step 3 | `packages/cli/test/modules.test.ts:50` |
| gives the data of each period to that period and to no other | Step 3, RN-027 | `packages/cli/test/modules.test.ts:102` |
| aplica las insignias y arquetipos propios del archivo de reglas | Step 1, step 4 | `packages/cli/test/pipeline.test.ts:93` |
| firma un JWT RS256 válido de 9 minutos con el identificador de la App | Step 2 | `packages/cli/test/apptoken.test.ts:14` |
| sin token ni App, el error lo explica; con App, la lectura usa el token de instalación | A2 | `packages/cli/test/apptoken.test.ts:56` |
| el id de una persona no puede escribir fuera de data/people | A5 | `packages/cli/test/harden.test.ts:160` |
| un token que acaba en los datos detiene la publicación | A6 | `packages/cli/test/harden.test.ts:184` |
| el archivo de claves y la caché no pueden quedar dentro del sitio | A6 | `packages/cli/test/harden.test.ts:170` |
| las rutas de reglas y de módulos no salen del directorio de la configuración ni del de trabajo | A1 | `packages/cli/test/harden.test.ts:123` |
| un 500 que persiste al leer los PR detiene la recolección y dice qué repositorio y qué paso | A9 | `packages/collect/test/completeness.test.ts:48` |
| sin permiso o desactivado en un repositorio: aviso y sigue | A8 | `packages/collect/test/completeness.test.ts:68` |
| pide los PR por actualización y recoge la revisión del periodo en un PR antiguo, con todas sus páginas de revisiones | Step 2, RN-035 | `packages/collect/test/completeness.test.ts:77` |
| nunca por la parte local de un correo ajeno | A3, RN-032 | `packages/collect/test/completeness.test.ts:174` |
| un fallo detiene la compilación y no escribe el sitio | A9, RN-033 | `packages/cli/test/collection.test.ts:16` |
| el archivo tiene prioridad y no arrastra el salto de línea | RN-036 | `packages/cli/test/credentials.test.ts:33` |
| falta: la compilación se detiene y el informe queda en el sitio que sigue publicado | RF-019, RN-036 | `packages/cli/test/credentials.test.ts:72` |
| espera hasta la hora de reposición sin gastar los reintentos de fallos pasajeros | Step 2, RN-033 | `packages/collect/test/limits.test.ts:37` |
| lo que sale en dos páginas se cuenta una vez | Step 2, RN-033 | `packages/collect/test/limits.test.ts:100` |
| se pide uno nuevo cuando quedan menos de cinco minutos | Step 2 | `packages/collect/test/token.test.ts:31` |
| con varias lecturas a la vez hay una sola renovación | Step 2 | `packages/collect/test/token.test.ts:53` |
| de una App con escritura y más permisos pide solo lectura de lo que usa | Step 2 | `packages/cli/test/apptoken.test.ts:115` |
