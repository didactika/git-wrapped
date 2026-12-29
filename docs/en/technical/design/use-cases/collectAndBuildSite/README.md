---
id: UC-010
name: collectAndBuildSite
title: Collect the data and build the site
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-010 Collect the data and build the site — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/collectAndBuildSite/README.md) | [Analysis](../../../analysis/use-cases/collectAndBuildSite/README.md) | **Design** | [Implementation](../../../implementation/use-cases/collectAndBuildSite/README.md) | [Tests](../../../implementation/use-cases/collectAndBuildSite/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/collectAndBuildSite/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| cli (`build`, `collect`, `demo`) | command | `packages/cli/src/cli.ts:53` |
| collectDataset | pipeline | `packages/cli/src/pipeline.ts:60` |
| collectGitHubOrg, collectGitLabGroups, collectApiSource | collector | `packages/collect/src/github.ts:265` |
| assemblePeople | collector | `packages/collect/src/merge.ts:30` |
| loadModules, runProviders, writeModuleAssets | pipeline | `packages/cli/src/modules.ts:174` |
| periodsFor, attachModuleData | pipeline | `packages/cli/src/pipeline.ts:171` |
| writeSite | pipeline | `packages/cli/src/pipeline.ts:308` |
| buildBundle | core | `packages/core/src/bundle.ts:92` |
| hardenSite, assertNoSecrets | security | `packages/cli/src/harden.ts:171` |
| wrapped-sync (`publish`) | script | `deploy/sync.sh:39` |
| Action | Action | `action.yml:30` |

## Sequence

![Collect the data and build the site](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| git-wrapped build | `--config`, `--out`, `--cache`, `--from-cache`, `--keys-out`, `--web`, `--csp-connect`, `--csp-style-inline`, `--modules` | The site folder; exit 0 | Message and non-zero exit |
| Action `didactika/git-wrapped` | `config`, `out`, `keys-out`, `from-cache`, `app-client-id`, `app-private-key`, `app-owner`, `node-version`, `modules` | The folder `out` | Step fails |

## Data touched

| Data | Operation |
| --- | --- |
| Sources of any platform of the catalogue | Read |
| `config/wrapped.yml`, rules file, modules and their input files | Read |
| Output folder: `data/*`, web application, `modules.js`, `modules.css`, `_headers` | Create |
| Cache of the collected data (outside the site) | Create or read |
