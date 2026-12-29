---
id: UC-010
name: collectAndBuildSite
title: Collect the data and build the site
actor: Scheduler
package: Publication
requirement: RF-010, RF-019
entryPoints: "git-wrapped collect, git-wrapped build, git-wrapped demo, action.yml, deploy/sync.sh"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-010 Collect the data and build the site

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/collectAndBuildSite/README.md) | [Design](../../../design/use-cases/collectAndBuildSite/README.md) | [Implementation](../../../implementation/use-cases/collectAndBuildSite/README.md) | [Tests](../../../implementation/use-cases/collectAndBuildSite/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Scheduler |
| Package | Publication |
| Goal | Read the sources, compute the Wrapped of each person and write the static site, ready to publish. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-010 |
| Domain entities | Configuration, Source, Account, Person, ActivityEvent, Wrapped, RulePack, ModuleData |

## Context

The site is static, so everything a visitor sees is computed ahead, in an environment that holds the credentials: a GitHub Action, a container that repeats on a schedule, a CronJob or a command line.

## Preconditions

- A valid `config/wrapped.yml` and a read-only credential for each source (token or GitHub App), or a local repository.

## Postconditions

- Success: The output folder holds the site, the data and the headers, and no secret. When a source asks for a credential, the site holds the state of each one, encrypted for the administrators on an encrypted instance.
- Failure: The build stops with a message that names the problem, without the value of any secret, and nothing is published; the previous site stays.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Starts the build. | Reads the configuration (at most 1 MiB), validates it with the schema, and loads the rules file and the modules from inside the working folder. |
| 2 | — | Collects the events of each source: GitHub organizations with a token or the installation token of a GitHub App; every other platform of the catalogue with its token (GitLab groups, Bitbucket workspaces and projects, organizations of Gitea and its forks, Azure DevOps projects, SourceHut users, Gerrit projects); a local repository, or a remote one cloned into a temporary folder without hooks and deleted afterwards; applying visibility, archived, forks, include and exclude. |
| 3 | — | Joins the accounts into people, drops the excluded ones, adds the fictional person if `demo_user` is set, works out the periods the site offers and runs the data providers of the modules once for each period. |
| 4 | — | For each person and period computes the statistics, the archetype and the badges, and writes the files of the person (see [encryptAndPublishPrivateData](../encryptAndPublishPrivateData/README.md) when encryption is on). |
| 5 | — | Writes `data/config.json`, `data/index.json` and `data/summary.json`, copies the web application, applies the content security policy and writes `_headers`. |
| 6 | — | Searches the output for the values of secrets and, if there are none, ends; the scheduler publishes the folder. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | The configuration or the rules file or a module is not valid, too big or outside the allowed folders. | Stops with the name of the field or the file. | End |
| A2 | 2 | The token variable is empty and there are no GitHub App credentials. | Stops saying which variable is missing. | End |
| A3 | 2 | A GitLab author cannot be assigned to one account without ambiguity. | Lists them in the log with masked emails and goes on. | Step 3 |
| A8 | 2 | A repository is empty, or one of its features is disabled or not permitted, or a limit is reached. | Leaves the data out, goes on and summarises it at the end of the log. | Step 3 |
| A9 | 2 | A failure persists after the retries, the credential is not valid or it cannot read the commits of any repository of a source. | Stops naming the repository and what was being read; no site is written. | End |
| A4 | 4 | A person has no activity in any of the periods. | Gets no file. | Step 5 |
| A5 | 3 | Two people have the same identifier or an identifier is not safe. | Stops naming the identifier. | End |
| A6 | 6 | A secret value is found in the output, or the keys file or the cache lie inside the site. | Stops without repeating the value; nothing is published. | End |
| A7 | Any | The scheduled synchronisation fails. | Keeps the previous site and tries again after the retry interval. | Step 1 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-001 | A person is recognised by their user name on each platform, never by email; a plain git repository, which has nothing else, identifies its authors by email. No email address is published. Accounts of one person on several platforms or instances are joined through the `people` list. |
| RN-002 | The identifier of a person is used as a file name: letters, digits, dot, hyphen and underscore, at most 64 characters, not starting with a dot or a hyphen. A repeated identifier stops the build. |
| RN-006 | With a calendar-year period and `history: all`, one Wrapped is built for each of the last twelve years with activity. A year without activity is not offered, and a person with no activity in any period gets no file. |
| RN-026 | With a calendar-year period and no year in the configuration, the year that has just ended remains current until the day of `period.rollover` (1 February by default) of the next year, counted in the time zone of the configuration. |
| RN-027 | Data that a module provides reach only the Wrapped of the period for which its provider returned them. |
| RN-007 | Commit messages are never published as text and email addresses are never published. |
| RN-008 | With `visibility: public` only public repositories are read. |
| RN-032 | A commit without a user is assigned only on unambiguous evidence: a configured alias or email, a private address of the instance, the email of a member or a name that belongs to one account only. Never on the local part of an email. |
| RN-033 | No Wrapped is published half way without notice: a feature that is disabled or not permitted in a repository is left out and summarised, and any other failure to read stops the build. |
| RN-034 | With `visibility: all` and no encryption, the configuration must confirm the publication of private data with `publish_private_data_unencrypted`. |
| RN-035 | Each item is counted by its own date in the configured time zone: a pull request opened by its creation, a merged one by its merge and a review by its date. A commit repeated in a fork counts once, in the original. |
| RN-010 | The keys file, the accounts file and the cache must lie outside the site folder, and the build fails when the finished site contains the value of a secret. |
| RN-018 | A scheduled synchronisation writes each build in its own folder and publishes it with an atomic switch; when a build fails the previous site stays. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
