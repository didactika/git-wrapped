---
id: RQ
status: reviewed
origin: code
sourceOfTruth: code
---

# Requirements catalogue

## Functional

| ID | Requirement | Priority | Use cases |
| --- | --- | --- | --- |
| RF-001 | A visitor signs in with GitHub, GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud, Azure DevOps, a personal link or, on a demo, a role. | High | UC-001 |
| RF-002 | A person sees the cover of each year and plays the story of the Wrapped, with details of each screen and sound. | High | UC-002 |
| RF-003 | A person sees their years on a timeline, the trends between them and two years side by side. | Medium | UC-003 |
| RF-004 | A person recomputes their Wrapped in the browser with their GitHub account, with private repositories and organizations if they wish. | Medium | UC-004 |
| RF-005 | An administrator sees everyone who contributed, with filters, totals, a chart and details. | Medium | UC-005 |
| RF-006 | An administrator chooses the period, the sources and the repository filters. | Medium | UC-006 |
| RF-007 | An administrator decides which sign-in providers the instance offers, in which order and with which text. | High | UC-007 |
| RF-008 | The changes produced by the administration area can be applied by copying them, downloading them or as a pull request that is not merged. | High | UC-006, UC-007, UC-008, UC-016 |
| RF-009 | An administrator starts the publication workflow of the repository from the site. | Medium | UC-009 |
| RF-010 | The build reads GitHub, GitLab, Bitbucket, Gitea, Forgejo, Codeberg, Gogs, Azure DevOps, SourceHut, Gerrit and any git repository, joins accounts into people, computes each Wrapped and writes a static site. | High | UC-010 |
| RF-011 | The build can publish each person's data encrypted with their own key and produce the keys files. | High | UC-011 |
| RF-012 | A scheduled workflow can ask how many days are left until `publish_on` and which reminder is due. | Low | UC-013 |
| RF-013 | The sign-in service delivers the personal file and key of an encrypted instance to the account that owns them. | High | UC-012 |
| RF-014 | A person installs the site as an app from the browser and opens it in its own window; the static files of the site are kept on the device so that it opens without a connection, and no personal data is ever kept. | Medium | UC-014 |
| RF-015 | An administrator copies the data of the instance into Neo4j, MongoDB, MySQL or PostgreSQL, repeatably, without the site needing a database. | Low | UC-015 |
| RF-016 | An administrator designs badges and archetypes, sees who would earn them and imports or exports the rules file. | Medium | UC-016 |
| RF-017 | An instance adds data, screens, rules and styles of its own with modules of its repository. | Medium | UC-017 |
| RF-018 | With a calendar-year period, the year that ends stays current until the day of the change and the earlier years stay available. | Medium | UC-018 |
| RF-019 | An administrator sees, for each source, which credential it needs, how to give it in the deployment of the instance and the state found by the last build. | Medium | UC-006, UC-010 |
| RF-020 | An instance chooses which years are published; a hidden year is in no published file. | High | UC-010, UC-011, UC-019 |
| RF-021 | The build keeps what it computed about each closed year and publishes it when the sources no longer give it; a year is rebuilt or a person deleted only on request; a year computed when not everything could be read is replaced when a later build reads no less. | High | UC-020 |
| RF-022 | The people who subscribe to the issue of a closed year are told once when that year opens. | Low | UC-021 |
| RF-023 | With a settings store, an administrator saves what they edit, sees the history and restores an earlier entry. | Medium | UC-022 |

## Non-functional

| ID | Quality attribute | Requirement | Measure | Priority |
| --- | --- | --- | --- | --- |
| RNF-001 | Security | No secret reaches the published site, and the site runs under a strict content security policy. | The build fails when the output contains the value of a secret; the policy allows no inline script and no remote resource. | High |
| RNF-002 | Privacy | Nobody's Wrapped is shown without signing in, the site never lists people to visitors, and encrypted files carry names that do not reveal their owner. | Email addresses and commit messages are never published as text. | High |
| RNF-003 | Simplicity of hosting | The site needs no database and no server of its own. | It runs on GitHub Pages or any static host; only the sign-in service is a service. | High |
| RNF-004 | Accessibility | Every control works with the keyboard, the story respects reduced motion and the page offers a link to skip to the content. | Tabs, charts and detail controls are buttons with names; `prefers-reduced-motion` stops the automatic advance. | Medium |
| RNF-005 | Languages | English and Spanish are complete, and a language is never published half done. | The tests fail when a language has keys that English lacks or lacks keys that it has. | Medium |
| RNF-006 | Deployability | The site, the sign-in service and the synchronisation run as unprivileged containers with a read-only file system and no secret in the image. | Compose, Kubernetes and Helm files are validated in every pull request. | Medium |
| RNF-007 | Availability of the publication | A failed build never leaves visitors with a half-built site. | Each build goes to its own folder and is published by an atomic switch; the previous site stays when a build fails. | Medium |
| RNF-008 | Abuse protection | The sign-in service limits requests per address and answers only allowed origins. | 30 POST requests per minute and address by default, answered with 429 and `Retry-After`. | Medium |

## Business rules

Rules live in the dictionary of the [domain model](../domain/README.md#business-rules). The rules that change behaviour are repeated in the use cases that apply them.
