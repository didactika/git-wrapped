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
| cli | orden | `packages/cli/src/cli.ts:75` |
| buildFromConfig | canalización | `packages/cli/src/pipeline.ts:318` |
| collectDataset | canalización | `packages/cli/src/pipeline.ts:77` |
| writeSite | canalización | `packages/cli/src/pipeline.ts:242` |
| bundlesFor | canalización | `packages/cli/src/pipeline.ts:223` |
| loadPack, attachImpact | canalización | `packages/cli/src/pipeline.ts:147` |
| installationToken | credenciales | `packages/cli/src/apptoken.ts:29` |
| collectGitLabGroups | recolector | `packages/collect/src/gitlab.ts:43` |
| collectLocalGit | recolector | `packages/collect/src/git.ts:16` |
| buildDemo | canalización | `packages/cli/src/pipeline.ts:341` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| lee el repositorio, une alias y escribe el sitio | Flujo principal | `packages/cli/test/pipeline.test.ts:46` |
| atribuye commits por miembros y alias y registra los que no encajan | A3 | `packages/collect/test/collect.test.ts:55` |
| asocia el archivo de impacto a cada persona y omite a quien no tiene entrada | Paso 3 | `packages/cli/test/pipeline.test.ts:97` |
| aplica las insignias y arquetipos propios del archivo de reglas | Paso 1, paso 4 | `packages/cli/test/pipeline.test.ts:137` |
| firma un JWT RS256 válido de 9 minutos con el identificador de la App | Paso 2 | `packages/cli/test/apptoken.test.ts:12` |
| sin token ni App, el error lo explica; con App, la lectura usa el token de instalación | A2 | `packages/cli/test/apptoken.test.ts:47` |
| el id de una persona no puede escribir fuera de data/people | A5 | `packages/cli/test/harden.test.ts:880` |
| un token que acaba en los datos detiene la publicación | A6 | `packages/cli/test/harden.test.ts:904` |
| el archivo de claves y la caché no pueden quedar dentro del sitio | A6 | `packages/cli/test/harden.test.ts:890` |
| las rutas de reglas e impacto no salen del directorio de la configuración ni del de trabajo | A1 | `packages/cli/test/harden.test.ts:846` |
