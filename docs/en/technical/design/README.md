---
id: DES
status: reviewed
origin: code
sourceOfTruth: code
---

# Design

## Architecture

git-wrapped is a **static site computed by a build**. The build (`packages/cli`, with `packages/collect` and `packages/core`) runs where the credentials are and writes files; the site (`packages/web`, Preact and Vite) reads those files in the browser; an optional **sign-in service** (`auth/worker`) exchanges the GitHub code for a token and delivers personal keys. The choices behind this are recorded as decisions in the [quality folder](../quality/README.md).

| Layer | Package | Responsibility |
| --- | --- | --- |
| Presentation | `packages/web` | Views, story player, charts, sign-in, administration, sound. |
| Domain | `packages/core` | Types, configuration schema, periods, statistics, rules, bundles, encryption, reminders, security helpers. |
| Extension | `packages/module-api` | `defineModule`, types, validation and HTML, detail and music helpers of the modules. |
| Collection | `packages/collect` | The catalogue of platforms is in `packages/core`; one collector per platform (GitHub, GitLab, Bitbucket, Gitea and its forks, Gogs, Azure DevOps, SourceHut, Gerrit, git) and the joining of identities. |
| Publication | `packages/cli` | Commands, pipeline, hardening, GitHub App token, keys files. |
| Export (optional) | `packages/analytics` | Neutral model of the data and one writer for Neo4j, MongoDB, MySQL and PostgreSQL. |
| Access | `auth/worker` | Token exchange and key delivery, as a Cloudflare Worker or a container. |
| Operation | `deploy`, `Dockerfile`, `action.yml` | Compose, Kubernetes, Helm, the synchronisation script and the Action. |

## Design classes

![Design classes](./class-diagram.svg)

## Components

![Components](./components/components.svg)

The components, what they use and what they require. Deployment shows where they run; this diagram shows how they are assembled.

## Data model

![Data model](./data-model/data-model.svg)

There is no database: the data are files. The ones in `data/` are published; `keys.json` and `worker-accounts.json` are written outside the site and never published.

## Data pipeline

![Data pipeline](./pipeline/pipeline.svg)

## Data layers

![Data layers](./data-layers/data-layers.svg)

The **public** layer holds contributions to public repositories and is computed in the build. The **personal** layer is computed in the browser of a person with their own token and lives only in the tab. The **internal** layer joins private sources in the build and is published encrypted, one key per person.

## Deployment

![Deployment](./deployment/deployment.svg)

## Use-case realizations

| ID | Use case | Sequence |
| --- | --- | --- |
| UC-001 | [Sign in](./use-cases/signIn/README.md) | [sequence](./use-cases/signIn/sequence.svg), [sequence-gitlab](./use-cases/signIn/sequence-gitlab.svg), [sequence-platforms](./use-cases/signIn/sequence-platforms.svg) |
| UC-002 | [View my Wrapped](./use-cases/viewMyWrapped/README.md) | [sequence](./use-cases/viewMyWrapped/sequence.svg) |
| UC-003 | [View my journey](./use-cases/viewJourney/README.md) | [sequence](./use-cases/viewJourney/sequence.svg) |
| UC-004 | [Update my data](./use-cases/updateMyData/README.md) | [sequence](./use-cases/updateMyData/sequence.svg) |
| UC-005 | [Review the team](./use-cases/reviewTeam/README.md) | [sequence](./use-cases/reviewTeam/sequence.svg) |
| UC-006 | [Choose the data](./use-cases/chooseData/README.md) | [sequence](./use-cases/chooseData/sequence.svg) |
| UC-007 | [Manage sign-in providers](./use-cases/manageSignInProviders/README.md) | [sequence](./use-cases/manageSignInProviders/sequence.svg) |
| UC-008 | [Apply the configuration changes](./use-cases/applyConfiguration/README.md) | [sequence](./use-cases/applyConfiguration/sequence.svg) |
| UC-009 | [Sync the site](./use-cases/syncSite/README.md) | [sequence](./use-cases/syncSite/sequence.svg) |
| UC-010 | [Collect the data and build the site](./use-cases/collectAndBuildSite/README.md) | [sequence](./use-cases/collectAndBuildSite/sequence.svg) |
| UC-011 | [Encrypt and publish private data](./use-cases/encryptAndPublishPrivateData/README.md) | [sequence](./use-cases/encryptAndPublishPrivateData/sequence.svg) |
| UC-012 | [Deliver my personal key](./use-cases/deliverPersonalKey/README.md) | [sequence](./use-cases/deliverPersonalKey/sequence.svg) |
| UC-013 | [Send reminders](./use-cases/sendReminders/README.md) | [sequence](./use-cases/sendReminders/sequence.svg) |
| UC-014 | [Install as an app](./use-cases/installAsApp/README.md) | [sequence](./use-cases/installAsApp/sequence.svg) |
| UC-015 | [Export the data to a database](./use-cases/exportData/README.md) | [sequence](./use-cases/exportData/sequence.svg) |
| UC-016 | [Design badges and archetypes](./use-cases/designBadges/README.md) | [sequence](./use-cases/designBadges/sequence.svg) |
| UC-017 | [Extend the site with a module](./use-cases/extendWithModules/README.md) | [sequence](./use-cases/extendWithModules/sequence.svg) |
| UC-018 | [Move to the new year](./use-cases/changeYear/README.md) | [sequence](./use-cases/changeYear/sequence.svg) |

## Project configuration

See [project-configuration.md](./project-configuration.md).
