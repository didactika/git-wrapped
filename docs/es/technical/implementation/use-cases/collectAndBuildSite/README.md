---
id: UC-010
name: collectAndBuildSite
title: Recoger los datos y construir el sitio
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-010 Recoger los datos y construir el sitio — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/collectAndBuildSite/README.md) | [Análisis](../../../analysis/use-cases/collectAndBuildSite/README.md) | [Diseño](../../../design/use-cases/collectAndBuildSite/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/collectAndBuildSite/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/collectAndBuildSite/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| cli | orden | `packages/cli/src/cli.ts:55` |
| credentialValue | servicio | `packages/core/src/credentials.ts:30` |
| credentialReport | servicio | `packages/cli/src/credentials.ts` |
| buildFromConfig | canalización | `packages/cli/src/pipeline.ts:449` |
| collectDataset | canalización | `packages/cli/src/pipeline.ts:60` |
| writeSite | canalización | `packages/cli/src/pipeline.ts:308` |
| bundlesFor | canalización | `packages/cli/src/pipeline.ts:292` |
| loadPack | canalización | `packages/cli/src/pipeline.ts:155` |
| loadModules, runProviders | canalización | `packages/cli/src/modules.ts:174` |
| periodsFor, attachModuleData | pipeline | `packages/cli/src/pipeline.ts:171` |
| installationAccess | credenciales | `packages/cli/src/apptoken.ts:41` |
| renewableToken | credenciales | `packages/collect/src/token.ts:15` |
| collectGitLabGroups | recolector | `packages/collect/src/gitlab.ts:172` |
| collectLocalGit | recolector | `packages/collect/src/git.ts:16` |
| collectGitHubOrg | recolector | `packages/collect/src/github.ts:265` |
| attempt, mapLimit | recolector | `packages/collect/src/common.ts:33` |
| noticeSummary | canalización | `packages/cli/src/pipeline.ts:128` |
| buildDemo | canalización | `packages/cli/src/pipeline.ts:518` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| lee el repositorio, une alias y escribe el sitio | Flujo principal | `packages/cli/test/pipeline.test.ts:42` |
| atribuye commits por miembros y alias y registra los que no encajan | A3 | `packages/collect/test/collect.test.ts:55` |
| añade datos, pantallas, reglas y su propio código y estilos al sitio | Paso 3 | `packages/cli/test/modules.test.ts:51` |
| da a cada periodo sus datos y a ningún otro | Paso 3, RN-027 | `packages/cli/test/modules.test.ts:103` |
| aplica las insignias y arquetipos propios del archivo de reglas | Paso 1, paso 4 | `packages/cli/test/pipeline.test.ts:224` |
| firma un JWT RS256 válido de 9 minutos con el identificador de la App | Paso 2 | `packages/cli/test/apptoken.test.ts:14` |
| sin token ni App, el error lo explica; con App, la lectura usa el token de instalación | A2 | `packages/cli/test/apptoken.test.ts:56` |
| el id de una persona no puede escribir fuera de data/people | A5 | `packages/cli/test/harden.test.ts:160` |
| un token que acaba en los datos detiene la publicación | A6 | `packages/cli/test/harden.test.ts:184` |
| el archivo de claves y la caché no pueden quedar dentro del sitio | A6 | `packages/cli/test/harden.test.ts:170` |
| las rutas de reglas y de módulos no salen del directorio de la configuración ni del de trabajo | A1 | `packages/cli/test/harden.test.ts:123` |
| un 500 que persiste al leer los PR detiene la recolección y dice qué repositorio y qué paso | A9 | `packages/collect/test/completeness.test.ts:48` |
| sin permiso o desactivado en un repositorio: aviso y sigue | A8 | `packages/collect/test/completeness.test.ts:68` |
| pide los PR por actualización y recoge la revisión del periodo en un PR antiguo, con todas sus páginas de revisiones | Paso 2, RN-035 | `packages/collect/test/completeness.test.ts:77` |
| nunca por la parte local de un correo ajeno | A3, RN-032 | `packages/collect/test/completeness.test.ts:174` |
| un fallo detiene la compilación y no escribe el sitio | A9, RN-033 | `packages/cli/test/collection.test.ts:16` |
| el archivo tiene prioridad y no arrastra el salto de línea | RN-036 | `packages/cli/test/credentials.test.ts:34` |
| falta: la compilación se detiene y el informe queda en el sitio que sigue publicado | RF-019, RN-036 | `packages/cli/test/credentials.test.ts:80` |
| espera hasta la hora de reposición sin gastar los reintentos de fallos pasajeros | Paso 2, RN-033 | `packages/collect/test/limits.test.ts:37` |
| lo que sale en dos páginas se cuenta una vez | Paso 2, RN-033 | `packages/collect/test/limits.test.ts:100` |
| se pide uno nuevo cuando quedan menos de cinco minutos | Paso 2 | `packages/collect/test/token.test.ts:31` |
| con varias lecturas a la vez hay una sola renovación | Paso 2 | `packages/collect/test/token.test.ts:53` |
| de una App con escritura y más permisos pide solo lectura de lo que usa | Paso 2 | `packages/cli/test/apptoken.test.ts:115` |
