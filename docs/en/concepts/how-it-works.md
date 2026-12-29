---
title: "How it works"
summary: "How a build turns repositories into a static site, how the site decides what each visitor sees, and the files it publishes."
order: 10
---

git-wrapped has a build and a site. The build runs where your credentials are, reads the sources and writes files. The site is a static application that reads those files in the visitor's browser. Nothing runs on a server while people use the site, except the optional sign-in service.

## The build

```text
flowchart LR
  A[Sources] --> B[Collect]
  B --> C[Join accounts per person]
  C --> D[Statistics, archetype, badges]
  D --> E{encrypt?}
  E -- no --> F[Plain JSON files]
  E -- yes --> G[Encrypted files]
  F --> H[Static site]
  G --> H
```

1. **Collect.** The build reads the [platforms](page:reference/platforms) of the configuration (organizations, groups, projects or repositories) with a read-only credential. Commits, pull requests, reviews, issues and pipelines are gathered for each account.
2. **Join.** Accounts are joined into people with the `people` list of the configuration. A person is recognised by their user name on each platform, not by their email.
3. **Compute.** For each person and each period the build computes the statistics, picks the archetype and evaluates the badges. With `history: all` and a calendar-year period it builds a Wrapped for each year that has activity. The `years` key of the configuration chooses which of them are published (see [Configuration](page:reference/configuration)).
4. **Write.** It writes the site: the web application, `data/config.json` and one file per person. With `encrypt: true` each file is encrypted with its own key.
5. **Check.** Before finishing it looks for secrets in the output and fails if it finds one, applies the content security policy and writes the headers file.

A sync you run yourself repeats these steps on a schedule and publishes the result. See [Self-hosted deployment](page:guides/developers/self-hosted-deployment).

## What is counted, and when

Every figure is counted by its own date, on the day that date is in the time zone of the configuration.

| Figure | Date that counts |
|---|---|
| Commits, lines, days, hours and streaks | Date of the commit. |
| Pull requests opened, reviews received and time to the first review | Date the pull request was opened. |
| Pull requests merged | Date of the merge, also when the pull request was opened before the period. |
| Reviews given | Date of the review, also when the pull request is older. |
| Issues opened and closed | Date of creation and date of closing. |
| Pipelines | Date the pipeline was created. |

Pull requests and issues are selected by their last update, so recent activity on an old one is included. A commit that is both in a repository and in its fork counts once, for the original repository.

## When something cannot be read

A Wrapped is never published with part of its data missing without notice.

- **Temporary failures** (rate limits, errors of the server and of the network) are retried, waiting as long as the platform asks, up to two minutes for each attempt.
- **An exhausted usage limit** does not end a build from the command line, the action or the containers: it waits until the time at which the platform restores the limit, up to 65 minutes for each wait, and writes that time in its log. A request gives up after five such waits. The update made in the browser waits at most two minutes. The token of a GitHub App is valid for one hour: a build that has the credentials of the App creates a new one before it expires (see [Credentials](page:guides/developers/credentials#long-collections)).
- **A feature that is disabled or not permitted in a repository**, such as issues or pipelines, or an empty repository, is left out. The build continues and its log ends with a summary of what was not read and in which repositories.
- **Any other failure** stops the build with a message that names the repository and what was being read. Nothing is published and the previous site stays. The build also stops when the credential cannot read the commits of any repository of a source.

Up to four repositories are read at a time. These limits apply to each source; when one is reached, the log says what was left out.

| Item | Limit |
|---|---|
| Repositories of a source | 5,000 |
| Commits of a repository | 100,000 |
| Pull requests or merge requests of a repository | At least 20,000 |
| Issues of a repository | At least 20,000 |
| Pipelines of a repository | 20,000 |

## The site

When the site loads it reads `data/config.json`: the title, the languages, the period, whether it is a demo, whether it is encrypted, the sign-in providers and, on an instance without encryption, the list of administrators. It never contains a secret.

| Visitor | What the site does |
|---|---|
| Not signed in | Shows the sign-in screen and nothing else. An address that needs a session leads to it and returns you afterwards. |
| Signed in with GitHub or GitLab | Finds the file of the person that owns that account and shows the cover. If the account is an administrator it also shows the administration area. |
| Signed in on an encrypted instance | Asks the sign-in service for the personal file and key, downloads the encrypted file and decrypts it in the browser. |
| With a personal link | Downloads the encrypted file named in the link and decrypts it with the key in the link. |
| Demo role | Opens the fictional person or the administration, of a synthetic organization on a demo site and of the team on an instance with `demo_user: true`. |

## Three layers of data

| Layer | What it holds | Where it is computed | Where it ends up |
|---|---|---|---|
| Public | Contributions to public repositories, for every contributor | During the build | In the published site. Not in git. |
| Personal | Everything a person can read, including private repositories | In their browser, after **Update my data** | Nowhere. Memory only. |
| Internal | Several sources joined per person, optionally encrypted | During the build, in your own environment | Encrypted files, one key per person |

See [Privacy and access](page:concepts/privacy-and-access) for what each layer means in practice and [Published files](page:reference/published-files) for the files.

## Periods and years

A Wrapped covers a period: a calendar year, the last 12 months, a half year, a quarter, three years or a custom span that starts on a day and month you choose. The Wrapped of the configured period is the person's current one. With a calendar-year period and `history: all`, the earlier years are published too, and the site offers them as a year selector, a timeline and the journey.

### Change of year

With a calendar-year period and no year in the configuration, the year that has just ended remains the current Wrapped during January, and the new year becomes the current one on 1 February. The day is counted in the time zone of the configuration and is changed with `period.rollover`; with `01-01` the new year is the current one from its first day.

While the previous year is current, the year under way appears in the year selector only when it has activity. A year without activity is not offered.

The year under way is never set against a whole year: the journey compares it with the same days of the year before and says so, for commits, active days and longest streak. Lines, reviews, languages and hours are compared between whole years only. The **Compare with the previous period** switch of the Data page turns every comparison with an earlier period off.



Data that a [module](page:guides/developers/modules) adds appear only in the Wrapped of the period they belong to.

## Languages

The site shows English or Spanish by default and uses the language of the browser the first time. Numbers, dates and plurals follow the language. See [Add a language](page:guides/developers/add-a-language).
