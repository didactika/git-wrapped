---
id: MAP
status: reviewed
origin: code
sourceOfTruth: code
---

# Code map

## Packages

| Folder | Contents |
| --- | --- |
| `packages/core` | Domain: types, configuration, periods, statistics, rules, bundles, encryption, reminders, security helpers, synthetic data. |
| `packages/collect` | One collector for each platform of the catalogue (`packages/core/src/platforms.ts`), and the joining of identities. |
| `packages/cli` | The `git-wrapped` command, the pipeline, hardening, keys files and the GitHub App token. |
| `packages/web` | The site: `views`, `auth`, `story`, `stats`, `charts`, `audio`, `ui`, `locales`. |
| `auth/worker` | The sign-in service: `index.ts` (logic), `server.ts` (Node server), `ratelimit.ts`. |
| `deploy`, `Dockerfile`, `action.yml`, `.github/workflows` | Compose, Kubernetes, Helm, the synchronisation script, the Action and the continuous integration. |

## Model elements

| Model element | Kind | Code location |
| --- | --- | --- |
| Person | entity | `packages/core/src/types.ts:18` |
| Account | entity | `packages/core/src/types.ts:6` |
| ActivityEvent | entity | `packages/core/src/types.ts:28` |
| CommitEvent | entity | `packages/core/src/types.ts:28` |
| PullEvent | entity | `packages/core/src/types.ts:42` |
| ReviewEvent | entity | `packages/core/src/types.ts:56` |
| IssueEvent | entity | `packages/core/src/types.ts:65` |
| PipelineEvent | entity | `packages/core/src/types.ts:72` |
| Period | entity | `packages/core/src/types.ts:121` |
| Wrapped | entity | `packages/core/src/bundle.ts:46` |
| Statistics | entity | `packages/core/src/stats.ts:38` |
| Archetype | entity | `packages/core/src/rules.ts:88` |
| Badge | entity | `packages/core/src/rules.ts:87` |
| RulePack | entity | `packages/core/src/rules.ts:90` |
| ModuleData | entity | `packages/module-api/src/types.ts:105` |
| Source | entity | `packages/core/src/config.ts:60` |
| PersonalKey | entity | `packages/cli/src/auth.ts:13` |
| Configuration | entity | `packages/core/src/config.ts:212` |
| SignInProvider | entity | `packages/web/src/types.ts:4` |
| Session | entity | `packages/web/src/auth/session.ts:8` |
| Reminder | entity | `packages/core/src/reminders.ts:27` |
| PersonFile | file format | `packages/web/src/types.ts:39` |
| PublicConfig | file format | `packages/web/src/types.ts:16` |
| SummaryRow | file format | `packages/cli/src/pipeline.ts:212` |

## Use cases

| Use case | Main entry | Card |
| --- | --- | --- |
| UC-001 Sign in | `packages/web/src/App.tsx:43` | [signIn](./use-cases/signIn/README.md) |
| UC-002 View my Wrapped | `packages/web/src/views/PersonHome.tsx:16` | [viewMyWrapped](./use-cases/viewMyWrapped/README.md) |
| UC-003 View my journey | `packages/web/src/views/Journey.tsx:12` | [viewJourney](./use-cases/viewJourney/README.md) |
| UC-004 Update my data | `packages/web/src/views/home/UpdateCard.tsx:12` | [updateMyData](./use-cases/updateMyData/README.md) |
| UC-005 Review the team | `packages/web/src/views/admin/People.tsx:20` | [reviewTeam](./use-cases/reviewTeam/README.md) |
| UC-006 Choose the data | `packages/web/src/views/admin/DataPage.tsx:30` | [chooseData](./use-cases/chooseData/README.md) |
| UC-007 Manage sign-in providers | `packages/web/src/views/admin/SignInPage.tsx:38` | [manageSignInProviders](./use-cases/manageSignInProviders/README.md) |
| UC-008 Apply the configuration changes | `packages/web/src/views/admin/Changes.tsx:50` | [applyConfiguration](./use-cases/applyConfiguration/README.md) |
| UC-009 Sync the site | `packages/web/src/views/admin/SyncPage.tsx:19` | [syncSite](./use-cases/syncSite/README.md) |
| UC-010 Collect the data and build the site | `packages/cli/src/cli.ts:90` | [collectAndBuildSite](./use-cases/collectAndBuildSite/README.md) |
| UC-011 Encrypt and publish private data | `packages/cli/src/pipeline.ts:308` | [encryptAndPublishPrivateData](./use-cases/encryptAndPublishPrivateData/README.md) |
| UC-012 Deliver my personal key | `packages/web/src/auth/access.ts:7` | [deliverPersonalKey](./use-cases/deliverPersonalKey/README.md) |
| UC-013 Send reminders | `packages/cli/src/cli.ts:103` | [sendReminders](./use-cases/sendReminders/README.md) |
| UC-014 Install as an app | `packages/web/src/pwa/Layer.tsx:14` | [installAsApp](./use-cases/installAsApp/README.md) |
| UC-015 Export the data to a database | `packages/cli/src/export.ts:18` | [exportData](./use-cases/exportData/README.md) |
| UC-016 Design badges and archetypes | `packages/web/src/views/admin/Studio.tsx:23` | [designBadges](./use-cases/designBadges/README.md) |
| UC-017 Extend the site with a module | `packages/module-api/src/define.ts:11` | [extendWithModules](./use-cases/extendWithModules/README.md) |
| UC-018 Move to the new year | `packages/core/src/period.ts:31` | [changeYear](./use-cases/changeYear/README.md) |
| UC-019 Choose the published years | `packages/web/src/views/admin/YearsPage.tsx:16` | [chooseYears](./use-cases/chooseYears/README.md) |
| UC-020 Keep the closed years | `packages/cli/src/archive.ts:212` | [keepClosedYears](./use-cases/keepClosedYears/README.md) |
| UC-021 Announce an opened year | `packages/cli/src/notify.ts:147` | [announceYear](./use-cases/announceYear/README.md) |
| UC-022 Save the settings | `auth/worker/src/admin.ts:78` | [saveSettings](./use-cases/saveSettings/README.md) |

## Business rules

Each rule of the [domain model](../domain/README.md#business-rules) names the function that enforces it.
