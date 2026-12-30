---
id: UC-010
name: collectAndBuildSite
title: Recoger los datos y construir el sitio
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-010 Recoger los datos y construir el sitio — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/collectAndBuildSite/README.md) | [Análisis](../../../analysis/use-cases/collectAndBuildSite/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/collectAndBuildSite/README.md) | [Pruebas](../../../implementation/use-cases/collectAndBuildSite/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/collectAndBuildSite/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| cli (`build`, `collect`, `demo`) | orden | `packages/cli/src/cli.ts:55` |
| collectDataset | canalización | `packages/cli/src/pipeline.ts:60` |
| collectGitHubOrg, collectGitLabGroups, collectApiSource | recolector | `packages/collect/src/github.ts:265` |
| assemblePeople | recolector | `packages/collect/src/merge.ts:30` |
| loadModules, runProviders, writeModuleAssets | canalización | `packages/cli/src/modules.ts:174` |
| periodsFor, attachModuleData | canalización | `packages/cli/src/pipeline.ts:171` |
| writeSite | canalización | `packages/cli/src/pipeline.ts:308` |
| buildBundle | núcleo | `packages/core/src/bundle.ts:92` |
| hardenSite, assertNoSecrets | seguridad | `packages/cli/src/harden.ts:171` |
| wrapped-sync (`publish`) | script | `deploy/sync.sh:51` |
| Action | Action | `action.yml:30` |

## Secuencia

![Recoger los datos y construir el sitio](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| git-wrapped build | `--config`, `--out`, `--cache`, `--from-cache`, `--keys-out`, `--web`, `--csp-connect`, `--csp-style-inline`, `--modules` | La carpeta del sitio; salida 0 | Mensaje y salida distinta de cero |
| Action `didactika/git-wrapped` | `config`, `out`, `keys-out`, `from-cache`, `app-client-id`, `app-private-key`, `app-owner`, `node-version`, `modules` | La carpeta `out` | El paso falla |

## Datos que toca

| Dato | Operación |
| --- | --- |
| Fuentes de cualquier plataforma del catálogo | Leer |
| `config/wrapped.yml`, archivo de reglas, módulos y sus archivos de entrada | Leer |
| Carpeta de salida: `data/*`, aplicación web, `modules.js`, `modules.css`, `_headers` | Crear |
| Caché de los datos recogidos (fuera del sitio) | Crear o leer |
