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
| cli (`build`, `collect`, `demo`) | command | `packages/cli/src/cli.ts:77` |
| collectDataset | pipeline | `packages/cli/src/pipeline.ts:22` |
| collectGitHubOrg, collectGitLabGroups, collectLocalGit | collector | `packages/collect/src/github.ts:126` |
| assemblePeople | collector | `packages/collect/src/merge.ts:26` |
| loadModules, runProviders, writeModuleAssets | pipeline | `packages/cli/src/modules.ts:174` |
| writeSite | pipeline | `packages/cli/src/pipeline.ts:156` |
| buildBundle | core | `packages/core/src/bundle.ts:74` |
| hardenSite, assertNoSecrets | security | `packages/cli/src/harden.ts:163` |
| wrapped-sync (`publish`) | script | `deploy/sync.sh:19` |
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
| Sources (GitHub, GitLab, git) | Read |
| `config/wrapped.yml`, rules file, modules and their input files | Read |
| Output folder: `data/*`, web application, `modules.js`, `modules.css`, `_headers` | Create |
| Cache of the collected data (outside the site) | Create or read |
