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
| cli | command | `packages/cli/src/cli.ts:55` |
| credentialValue | service | `packages/core/src/credentials.ts:30` |
| credentialReport | service | `packages/cli/src/credentials.ts` |
| buildFromConfig | pipeline | `packages/cli/src/pipeline.ts:449` |
| collectDataset | pipeline | `packages/cli/src/pipeline.ts:60` |
| writeSite | pipeline | `packages/cli/src/pipeline.ts:308` |
| bundlesFor | pipeline | `packages/cli/src/pipeline.ts:292` |
| loadPack | pipeline | `packages/cli/src/pipeline.ts:155` |
| loadModules, runProviders | pipeline | `packages/cli/src/modules.ts:174` |
| periodsFor, attachModuleData | pipeline | `packages/cli/src/pipeline.ts:171` |
| installationAccess | credentials | `packages/cli/src/apptoken.ts:41` |
| renewableToken | credentials | `packages/collect/src/token.ts:15` |
| collectGitLabGroups | collector | `packages/collect/src/gitlab.ts:172` |
| collectLocalGit | collector | `packages/collect/src/git.ts:16` |
| collectGitHubOrg | collector | `packages/collect/src/github.ts:265` |
| attempt, mapLimit | collector | `packages/collect/src/common.ts:33` |
| noticeSummary | pipeline | `packages/cli/src/pipeline.ts:128` |
| buildDemo | pipeline | `packages/cli/src/pipeline.ts:518` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| reads the repository, joins aliases and writes the site | Main flow | `packages/cli/test/pipeline.test.ts:42` |
| attributes commits by members and aliases and records those that do not fit | A3 | `packages/collect/test/collect.test.ts:55` |
| adds data, screens, rules and its own script and styles to the site | Step 3 | `packages/cli/test/modules.test.ts:51` |
| gives the data of each period to that period and to no other | Step 3, RN-027 | `packages/cli/test/modules.test.ts:103` |
| applies the own badges and archetypes of the rules file | Step 1, step 4 | `packages/cli/test/pipeline.test.ts:224` |
| signs a valid 9-minute RS256 JWT with the App identifier | Step 2 | `packages/cli/test/apptoken.test.ts:14` |
| without token or App, the error explains it; with App, reading uses the installation token | A2 | `packages/cli/test/apptoken.test.ts:56` |
| the id of a person cannot write outside data/people | A5 | `packages/cli/test/harden.test.ts:160` |
| a token that ends up in the data stops the publication | A6 | `packages/cli/test/harden.test.ts:184` |
| the keys file and the cache cannot be inside the site | A6 | `packages/cli/test/harden.test.ts:170` |
| the paths of rules and modules do not leave the configuration or working directory | A1 | `packages/cli/test/harden.test.ts:123` |
| a persistent 500 when reading the PRs stops the collection and says which repository and step | A9 | `packages/collect/test/completeness.test.ts:48` |
| without permission or disabled in a repository: warns and goes on | A8 | `packages/collect/test/completeness.test.ts:68` |
| asks for PRs by update and picks up the review of the period in an old PR, with all its review pages | Step 2, RN-035 | `packages/collect/test/completeness.test.ts:77` |
| never by the local part of someone else’s e-mail | A3, RN-032 | `packages/collect/test/completeness.test.ts:174` |
| a failure stops the build and does not write the site | A9, RN-033 | `packages/cli/test/collection.test.ts:16` |
| the file takes precedence and does not drag the line break | RN-036 | `packages/cli/test/credentials.test.ts:34` |
| missing: the build stops and the report stays in the site that is still published | RF-019, RN-036 | `packages/cli/test/credentials.test.ts:80` |
| waits until the reset time without using up the retries of passing failures | Step 2, RN-033 | `packages/collect/test/limits.test.ts:37` |
| what comes out in two pages is counted once | Step 2, RN-033 | `packages/collect/test/limits.test.ts:100` |
| a new one is asked for when less than five minutes are left | Step 2 | `packages/collect/test/token.test.ts:31` |
| with several reads at once there is a single renewal | Step 2 | `packages/collect/test/token.test.ts:53` |
| of an App with write and more permissions it asks only read access to what it uses | Step 2 | `packages/cli/test/apptoken.test.ts:115` |
