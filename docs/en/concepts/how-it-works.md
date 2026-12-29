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
3. **Compute.** For each person and each period the build computes the statistics, picks the archetype and evaluates the badges. With `history: all` and a calendar-year period it builds a Wrapped for each of the last twelve years that have activity.
4. **Write.** It writes the site: the web application, `data/config.json` and one file per person. With `encrypt: true` each file is encrypted with its own key.
5. **Check.** Before finishing it looks for secrets in the output and fails if it finds one, applies the content security policy and writes the headers file.

A sync you run yourself repeats these steps on a schedule and publishes the result. See [Self-hosted deployment](page:guides/developers/self-hosted-deployment).

## The site

When the site loads it reads `data/config.json`: the title, the languages, the period, whether it is a demo, whether it is encrypted, the sign-in providers and, on an instance without encryption, the list of administrators. It never contains a secret.

| Visitor | What the site does |
|---|---|
| Not signed in | Shows the sign-in screen and nothing else. An address that needs a session leads to it and returns you afterwards. |
| Signed in with GitHub or GitLab | Finds the file of the person that owns that account and shows the cover. If the account is an administrator it also shows the administration area. |
| Signed in on an encrypted instance | Asks the sign-in service for the personal file and key, downloads the encrypted file and decrypts it in the browser. |
| With a personal link | Downloads the encrypted file named in the link and decrypts it with the key in the link. |
| Demo role | Opens the fictional person or the administration of a synthetic organization. |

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

While the previous year is current, the year under way appears in the year selector only when it has activity. A year without activity is not offered. The journey does not set the year under way against a whole year unless you choose to compare them.

Data that a [module](page:guides/developers/modules) adds appear only in the Wrapped of the period they belong to.

## Languages

The site shows English or Spanish by default and uses the language of the browser the first time. Numbers, dates and plurals follow the language. See [Add a language](page:guides/developers/add-a-language).
