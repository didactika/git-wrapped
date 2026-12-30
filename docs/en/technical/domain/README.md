---
id: DOM
status: reviewed
origin: code
sourceOfTruth: code
---

# Domain model

## Purpose

git-wrapped turns the history of repositories into a year in review for each person who contributed, shows it to that person after they sign in, and lets administrators choose the data, the rules and the access. This model names the concepts behind that: who a person is, what a Wrapped is made of, how it is computed and published, and how access is decided.

## Hierarchy of entities

The vertical position of an entity expresses its importance to the project objective. It is not UML inheritance or composition.

| Level | Meaning | Entities | Why they are here |
| --- | --- | --- | --- |
| 1 | Core: the project cannot exist without them | Person, Wrapped | git-wrapped exists to give each person the year in review of their own work. |
| 2 | Structural: depend directly on the core | Account, Period, ActivityEvent, Archetype, Badge | A Wrapped is made of the activity of the accounts of a person over a period, and shows an archetype and badges. |
| 3 | Detail: qualify or specialise level 2 | CommitEvent, PullEvent, ReviewEvent, IssueEvent, PipelineEvent, Statistics, RulePack, ModuleData, Source, PersonalKey, ArchivedYear | They describe how the figures are computed, what the rules are, where the data is read and how private files are opened. |
| 4 | Support: catalogues, audit, configuration | Configuration, SignInProvider, Session, Reminder, DataExport | They configure an instance and its access without changing what a Wrapped is. |

## Diagrams

### Overview

![Overview](./domain-model-simple.svg)

### People and their Wrapped

![People and their Wrapped](./domain-people.svg)

### Activity, sources and rules

![Activity, sources and rules](./domain-activity.svg)

### Configuration and access

![Configuration and access](./domain-configuration.svg)

## Entity dictionary

| Entity | Level | Definition | Key attributes | Omitted attributes and why |
| --- | --- | --- | --- | --- |
| Person | 1 | A contributor, known by one or more accounts. The Wrapped is about a person. | `id`, `name`, `aliases` | `lang`: a preference that is not used by any screen. |
| Wrapped | 1 | The year in review of one person for one period: statistics, archetype, badges and the list of screens that exist. | `period`, `stats`, `profile`, `slides`, `generatedAt` | `years`, `sources`, `tz`: copies of build facts. |
| Account | 2 | The identity of a person on a platform of the catalogue, or the author of a git repository. | `platform`, `host`, `login`, `tenant`, `subject` | `tenant` and `subject` only for Azure DevOps; never published. |
| Period | 2 | The span a Wrapped covers: calendar year, last 12 months, half year, quarter, three years or custom. | `start`, `end`, `label`, `months` | `prevStart`, `prevEnd`: used only to compare. |
| ActivityEvent | 2 | A commit, pull request, review, issue or pipeline of an account. | `repo`, `date`, `additions`, `deletions`, `state` | Messages, hashes and per-event details are not part of any published file. |
| CommitEvent | 3 | A commit. | `repo`, `sha`, `date`, `additions`, `deletions`, `files`, `message`, `langs`, `merge` |  |
| PullEvent | 3 | A pull or merge request. | `repo`, `number`, `createdAt`, `mergedAt`, `state`, `reviewers`, `firstReviewAt` |  |
| ReviewEvent | 3 | A review of a change. | `repo`, `pr`, `date`, `state`, `author` |  |
| IssueEvent | 3 | An issue. | `repo`, `number`, `createdAt`, `closedAt` |  |
| PipelineEvent | 3 | A run of a continuous integration pipeline. | `repo`, `date`, `status`, `durationSec`, `fixed` |  |
| Archetype | 2 | The profile that fits a person best, with an optional modifier. | `id`, `score`, `modifier` |  |
| Badge | 2 | A recognition earned by meeting a rule, with a rarity. | `id`, `rarity`, `secret` |  |
| Statistics | 3 | The figures computed for one person and one period: volume, rhythm, code, collaboration, delivery and trivia. | `volume.*`, `rhythm.*`, `code.*`, `collab.*` | Only the keys that a screen or a rule reads are listed. |
| RulePack | 3 | The archetypes, modifiers and badges in force: the built-in ones plus the rules file of the instance. | `archetypes`, `modifiers`, `badges` |  |
| ModuleData | 3 | Data per person that do not come from git, read by a module of the repository from its own files. | `id`, `inputs` |  |
| Source | 3 | Where activity is read from: organizations, groups, projects or a repository of one platform of the catalogue. | `type`, `host`, `token_env`, `repos` and the fields of each platform | Token names are configuration, not part of the model. |
| PersonalKey | 3 | The key that opens the encrypted file of one person, and the name of that file. | `file`, `key`, `admin` |  |
| ArchivedYear | 3 | What was computed about one person and one closed year, kept so it outlives its sources. | `year`, `statsVersion`, `digest`, `incomplete` | The computed Wrapped and the figures of the administration: they are those of Wrapped. |
| Configuration | 4 | The `config/wrapped.yml` of an instance, validated when it is read. | `title`, `modules`, `period`, `visibility`, `encrypt`, `admins` | Every option is listed in the configuration reference. |
| SignInProvider | 4 | A way to sign in: GitHub, GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud or Azure DevOps, with its public client identifier. | `type`, `host`, `tenant`, `client_id`, `proxy`, `order`, `visible` |  |
| Session | 4 | The sign-in of a visitor in a browser tab, with its roles. | `provider`, `login`, `expiresAt`, `access` | The token is never part of any published data. |
| Reminder | 4 | A warning before the day the Wrapped is generated. | `publish_on`, offsets |  |
| DataExport | 4 | The copy of the data of an instance in a database of the team: people, accounts, repositories, activity and figures of the period. | `instance`, `engine` | The connection is a secret of the environment, not part of the model. |

## Business rules

| ID | Rule | Entities | Source |
| --- | --- | --- | --- |
| RN-001 | A person is recognised by their account on each platform, never by email: at sign-in, on GitHub, GitLab and the Gitea family, by user name and numeric identifier together. Accounts of one person on several platforms or instances are joined through the `people` list. | Person, Account | `packages/collect/src/merge.ts:30` |
| RN-002 | The identifier of a person is used as a file name: letters, digits, dot, hyphen and underscore, at most 64 characters, not starting with a dot or a hyphen. A repeated identifier stops the build. | Person | `packages/core/src/security.ts:6` |
| RN-003 | A screen of the story exists only when there is data for it. | Wrapped | `packages/core/src/bundle.ts:38` |
| RN-004 | A condition whose data is missing is ignored, never treated as false. An archetype whose metrics are all missing is ignored. | Badge, Archetype, RulePack | `packages/core/src/rules.ts:93` |
| RN-005 | A person gets the archetype with the highest weighted score; a modifier is added when its condition holds. A badge with rarity `auto` takes its rarity from the share of people who earn it. | Archetype, Badge | `packages/core/src/rules.ts:168` |
| RN-006 | With a calendar-year period and `history: all`, one Wrapped is built for each year with activity. A person with no commits, pull requests or reviews gets no file. | Wrapped, Period | `packages/cli/src/pipeline.ts:181` |
| RN-020 | With `years`, a year is published when it is enabled, or when it is one of the following years and its generation day has arrived, and it is not closed. A hidden year is in no published file; on an encrypted instance an administrator receives a preview of their own. | Wrapped, Configuration | `packages/core/src/years.ts:33` |
| RN-037 | A closed year of a person is archived once; from then on the archive is what is published, until a rebuild is asked for. A rebuild that would lose data needs `--force`. An entry computed when not everything could be read is marked as incomplete and replaced when a build reads no less. | ArchivedYear | `packages/cli/src/archive.ts:212` |
| RN-038 | On an encrypted instance each entry of the archive has a key derived from the master key, the person and the year, and an opaque name. A file that does not open or validate stops the build. | ArchivedYear, PersonalKey | `packages/cli/src/archive.ts:109` |
| RN-026 | With a calendar-year period and no year in the configuration, the year that has just ended remains current until the day of `period.rollover` (1 February by default) of the next year, counted in the time zone of the configuration. | Period, Configuration | `packages/core/src/period.ts:31` |
| RN-027 | Data that a module provides reach only the Wrapped of the period for which its provider returned them. | ModuleData, Period | `packages/cli/src/pipeline.ts:184` |
| RN-007 | Commit messages are never published as text and email addresses are never published. | ActivityEvent, Wrapped | `packages/cli/src/pipeline.ts:308` |
| RN-008 | With `visibility: public` only public repositories are read. | Source | `packages/collect/src/github.ts:265` |
| RN-009 | Encrypted data: the key of each person is derived with HKDF-SHA-256 from a master secret of at least 256 bits and the identifier of the person; each file uses AES-GCM with a new random 96-bit vector and is bound to its name; any failure shows the same message. | PersonalKey | `packages/core/src/crypto.ts:56` |
| RN-010 | The keys file, the accounts file and the cache must lie outside the site folder, and the build fails when the finished site contains the value of a secret. | PersonalKey, Configuration | `packages/cli/src/harden.ts:225` |
| RN-011 | Each sign-in attempt carries a random `state` that is checked once when the provider returns; every provider except GitHub and Bitbucket Cloud also uses a PKCE challenge. The one-time code never stays in the address bar. | Session | `packages/web/src/auth/oauth.ts:60` |
| RN-012 | A session lasts at most eight hours (or the life of the provider token if shorter), lives in the session storage of the tab; only a GitHub token is kept after the identity is confirmed, the personal key is a non-extractable key in IndexedDB, and signing out clears both and revokes the token where the provider allows it. | Session | `packages/web/src/auth/session.ts:35` |
| RN-013 | An account is an administrator when the key service says so or, on an instance without encryption, when its account is in `admins` (`login` for github.com, `host/login` for any other), matched by the published identifier of the account. Only the listed account administers, not the other accounts of the same person. On an encrypted instance with `admin_by_link`, a personal link also administers when the file it opens says so, which the build writes for a person with any account in `admins`. Demo visitors get exactly the role they chose. | Session, Configuration | `packages/web/src/auth/roles.ts:34` |
| RN-014 | Only providers that are switched on and complete are offered and published. GitHub and Bitbucket Cloud providers need the address of the sign-in service; GitLab and Azure DevOps providers must not have one; Gitea, Forgejo and Codeberg providers may have it. | SignInProvider | `packages/core/src/config.ts:97`, `packages/core/src/config.ts:148` |
| RN-015 | The key service delivers a file and a key only to the account that the provider says owns the token, only to allowed origins, with a rate limit per address; for GitHub it accepts only tokens issued to its own App. | PersonalKey, Session | `auth/worker/src/index.ts:444` |
| RN-016 | A reminder is due when the days left until `publish_on` equal one of the offsets of the list (default 30, 14, 7, 3, 2 and 1 days). | Reminder | `packages/core/src/reminders.ts:23`, `packages/core/src/reminders.ts:27` |
| RN-017 | A live update is computed in the browser from the GitHub token of the session and is never stored or sent anywhere else. | Wrapped, Session | `packages/web/src/live.ts:9` |
| RN-018 | A scheduled synchronisation writes each build in its own folder and publishes it with an atomic switch; when a build fails the previous site stays. | Configuration | `deploy/sync.sh:51` |
| RN-019 | The service worker stores only the static files listed when the site was built and the public configuration. Personal data, encrypted files, the index and summary, sign-in and key answers, other origins and requests with an `Authorization` header are never stored. | Configuration, Session | `packages/core/src/pwa.ts:60` |
| RN-042 | The invitation to install appears only on the cover of a signed-in person, after the first interaction, never on the sign-in screen or inside the story, and not when the page already runs as an app. | Session | `packages/web/src/pwa/install.ts:104` |
| RN-021 | A new version of the site never replaces the running one by itself: it waits until the person chooses to update. | Configuration | `packages/web/src/pwa/sw.ts:114` |
| RN-022 | The export holds the people that the site publishes; e-mail addresses are never written, and commit messages only when asked. | DataExport, Person | `packages/analytics/src/model.ts:32` |
| RN-023 | An export changes and deletes only data that carries its instance name, in structures that the tool created. | DataExport | `packages/analytics/src/writers/sql.ts:51` |
| RN-024 | The database connection uses TLS with a verified certificate, except towards the same computer and the servers expressly allowed. | DataExport, Configuration | `packages/analytics/src/connection.ts:55` |
| RN-025 | An encrypted instance is exported only when the configuration asks for it expressly. | DataExport, Configuration | `packages/cli/src/export.ts:27` |
| RN-028 | A rule can be saved or imported only when every field is valid. A built-in rule is never edited: a change is a rule with the same identifier in the rules file. | Badge, Archetype, RulePack | `packages/web/src/admin/rules.ts:77` |
| RN-029 | The data provider of a module runs isolated: without network, environment variables or files other than the inputs it declares. | ModuleData | `packages/cli/src/modules.ts:118` |
| RN-036 | A credential is read from the variable named by the source or from the file named by that variable with the suffix `_FILE`, which takes precedence. Only its name, state and expiry date are published, never its value, and on an encrypted instance they are encrypted for the administrators. | Source, Configuration | `packages/core/src/credentials.ts:30` |
| RN-039 | With `personal_links: false` there are no personal links: the keys and file names differ from those of a site with links, and the option needs a sign-in provider with a key service on an encrypted instance. | PersonalKey, Configuration | `packages/cli/src/pipeline.ts`, `packages/core/src/config.ts` |
| RN-040 | A notice that a year is open is sent only with `notifications` configured and `notify.enabled`, on an issue of the year that was made while it was closed, once, no later than seven days after its generation day, and only when the identity of the token and the record of what was sent are verified. It carries the year and the address of the site. | Reminder, Configuration | `packages/cli/src/notify.ts`, `packages/core/src/notifications.ts` |
| RN-043 | Only an administrator of the sign-in service, matched by numeric identifier and listed in the settings when they name administrators, reads or saves; only the editable keys are accepted and a save names the version it was made on. | Configuration | `auth/worker/src/admin.ts:78` |
| RN-044 | A change of administrators or of accounts needs a confirmation and a sign-in of the last ten minutes, and always leaves an administrator who can sign in. | Configuration | `auth/worker/src/admin.ts:45` |
| RN-030 | A module cannot use the storage or the network of the browser or dynamic code, and cannot repeat the identifiers of the engine or of another module. | ModuleData, RulePack | `packages/cli/src/modules.ts:93` |
| RN-031 | A period without activity is not offered; when the current one has none, the latest earlier one with activity is the current one. | Period, Wrapped | `packages/core/src/bundle.ts:86` |
| RN-032 | A commit without a user is assigned only on unambiguous evidence: a configured alias or email, a private address of the instance, the email of a member or a name that belongs to one account only. Never on the local part of an email. | Account, Person, ActivityEvent | `packages/collect/src/gitlab.ts` |
| RN-033 | No Wrapped is published half way without notice: a feature that is disabled or not permitted in a repository is left out and summarised, and any other failure to read stops the build. | Source, ActivityEvent, Wrapped | `packages/collect/src/common.ts` |
| RN-034 | With `visibility: all` and no encryption, the configuration must confirm the publication of private data with `publish_private_data_unencrypted`. | Configuration | `packages/core/src/config.ts` |
| RN-035 | Each item is counted by its own date in the configured time zone: a pull request opened by its creation, a merged one by its merge and a review by its date. A commit repeated in a fork counts once, in the original. | ActivityEvent, Period, Statistics | `packages/core/src/stats.ts` |

## Lifecycles

A Wrapped goes from the data collected to the page of a person. A live update replaces it in the browser only.

![Wrapped](./entity-states/wrapped.svg)

A session starts at the sign-in, may ask for more permissions and ends when the visitor signs out or the time runs out.

![Session](./entity-states/session.svg)
