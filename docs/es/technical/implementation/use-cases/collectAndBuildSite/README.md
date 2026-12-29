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
| cli | orden | `packages/cli/src/cli.ts:49` |
| buildFromConfig | canalización | `packages/cli/src/pipeline.ts:325` |
| collectDataset | canalización | `packages/cli/src/pipeline.ts:41` |
| writeSite | canalización | `packages/cli/src/pipeline.ts:220` |
| bundlesFor | canalización | `packages/cli/src/pipeline.ts:204` |
| loadPack | canalización | `packages/cli/src/pipeline.ts:79` |
| loadModules, runProviders | canalización | `packages/cli/src/modules.ts:174` |
| periodsFor, attachModuleData | pipeline | `packages/cli/src/pipeline.ts:95` |
| installationToken | credenciales | `packages/cli/src/apptoken.ts:29` |
| collectGitLabGroups | recolector | `packages/collect/src/gitlab.ts:43` |
| collectLocalGit | recolector | `packages/collect/src/git.ts:16` |
| buildDemo | canalización | `packages/cli/src/pipeline.ts:361` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| lee el repositorio, une alias y escribe el sitio | Flujo principal | `packages/cli/test/pipeline.test.ts:46` |
| atribuye commits por miembros y alias y registra los que no encajan | A3 | `packages/collect/test/collect.test.ts:55` |
| añade datos, pantallas, reglas y su propio código y estilos al sitio | Paso 3 | `packages/cli/test/modules.test.ts:50` |
| da a cada periodo sus datos y a ningún otro | Paso 3, RN-027 | `packages/cli/test/modules.test.ts:101` |
| aplica las insignias y arquetipos propios del archivo de reglas | Paso 1, paso 4 | `packages/cli/test/pipeline.test.ts:137` |
| firma un JWT RS256 válido de 9 minutos con el identificador de la App | Paso 2 | `packages/cli/test/apptoken.test.ts:12` |
| sin token ni App, el error lo explica; con App, la lectura usa el token de instalación | A2 | `packages/cli/test/apptoken.test.ts:47` |
| el id de una persona no puede escribir fuera de data/people | A5 | `packages/cli/test/harden.test.ts:160` |
| un token que acaba en los datos detiene la publicación | A6 | `packages/cli/test/harden.test.ts:184` |
| el archivo de claves y la caché no pueden quedar dentro del sitio | A6 | `packages/cli/test/harden.test.ts:170` |
| las rutas de reglas y de módulos no salen del directorio de la configuración ni del de trabajo | A1 | `packages/cli/test/harden.test.ts:123` |
