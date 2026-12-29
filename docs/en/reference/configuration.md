---
title: "Configuration"
summary: "Every option of config/wrapped.yml: general keys, sources, people and accounts, impact data and reminders."
order: 10
---


The file is YAML and is validated when you build. An invalid file stops the build with a message that names the field.

| Key | Default | Meaning |
|---|---|---|
| `title` | `Wrapped` | Name shown in the header. |
| `edition` | `community` | `community` or `team`. The team edition adds impact screens when a provider supplies impact data. |
| `languages` | `[es, en]` | Languages offered to visitors. A language is offered only if its file exists. |
| `timezone` | `UTC` | Time zone used for hours, days and weekdays, for example `Europe/Madrid`. |
| `period.mode` | `calendar-year` | `calendar-year`, `rolling-12-months`, `half-year`, `quarter`, `three-years` or `custom`. |
| `period.year` | current year | Year for the calendar-based modes. |
| `period.start` and `period.months` | none | With `custom`: start day and month (`MM-DD`) and how many months it covers. |
| `publish_on` | none | Day and month (`MM-DD`) on which the Wrapped is generated. Used by `git-wrapped reminders`. |
| `visibility` | `public` | `public` reads public repositories only. `all` reads everything the token can read. |
| `people_mode` | `all-contributors` | `all-contributors` creates a Wrapped for everyone with contributions. `list` only for `people`. |
| `history` | `all` | `all` loads the whole history so visitors can see several years. `period` loads only the chosen period. |
| `people` | `[]` | People with several accounts or aliases (see below). |
| `exclude` | `[]` | Logins that must not get a Wrapped. A name applies to the accounts with that login on every platform; for a login that is an e-mail address, the part before `@` also applies. |
| `rules` | none | Path to a YAML file with your own badges and archetypes (see [Rules](page:reference/rules)). |
| `impact` | none | Path to a JSON file with impact data per person, relative to the configuration file (see [Impact data](#impact-data)). |
| `encrypt` | `false` | Encrypt each person's data with their own key (see [Privacy and access](page:concepts/privacy-and-access)). |
| `demo` | `false` | Marks the whole site as a demo with fictional data: a banner says that nothing is saved. Used by `git-wrapped demo`. |
| `demo_user` | `false` | Adds a fictional person to an instance with real data. |
| `domain` | none | Writes a `CNAME` file for a custom domain on GitHub Pages. |
| `auth` | none | Sign-in providers and the key service (see [Sign-in configuration](page:reference/sign-in-configuration)). |
| `analytics` | none | Optional export to a database (see [Database export](page:reference/analytics)). |
| `admins` | `[]` | Logins that receive the administration role after signing in: `login` for a github.com account, `host/login` for any other. |

## Sources

```yaml
sources:
  - type: github
    org: my-org
    token_env: GITHUB_TOKEN      # environment variable that holds a read-only token
    repos: { include: ["*"], exclude: ["legacy_*"], archived: false, forks: false }
  - type: gitlab
    host: gitlab.example.com
    groups: [group-a, group-b]   # subgroups are included
    token_env: GITLAB_TOKEN
  - type: git
    path: ./some-clone
```

`type` is one of `github`, `gitlab`, `bitbucket`, `bitbucket-server`, `gitea`, `forgejo`, `codeberg`, `gogs`, `azure-devops`, `sourcehut`, `gerrit`, `git` or `git-remote`. The fields, credentials and permissions of each one are in [Platforms](page:reference/platforms).

`include` and `exclude` accept `*` as a wildcard and are matched against the repository name.

## People and accounts

A person is recognised by their user name on each platform, not by their email; on Bitbucket Cloud the `login` is the `account_id`, and an Azure DevOps account also takes `tenant` and `subject` for encrypted instances (see the page of each [platform](page:reference/platforms)). When someone has accounts on several platforms or instances, list them once:

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: github, login: ana-dev }
      - { platform: gitlab, host: gitlab.example.com, login: ana.perez }
      - { platform: codeberg, login: ana }
```

`platform` accepts any of the source types. `host` is required for the platforms without a server of their own: Bitbucket Server, Gitea, Forgejo, Gogs and Gerrit. Bots are recognised by the conventions of each platform and get no Wrapped. E-mail addresses are never published: an account that is an address appears as the part before `@`.

On GitLab, commits carry a name and an email but not a user. They are matched with the project members and with `aliases` (names or emails). Authors that cannot be matched are listed in the build log.

## Impact data

The team edition can show how far someone's work reaches (accounts, sites, countries, the most used plugin, first and last use). Those figures do not come from git, so a provider writes them to a JSON file and `impact` points to it:

```yaml
impact: ../data/impact.json
```

The file maps each person `id` (the one in `people`) to their figures:

```json
{
  "ana": {
    "accounts": 1200, "teachers": 80, "students": 1100,
    "sites": 4, "countries": 2, "courses": 30, "actions": 50000,
    "topPlugin": { "name": "local_demo", "accounts": 400, "monthly": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
    "firstUse": "01-02 08:00", "lastUse": "12-20 18:00", "peakHour": "Tue 10:00"
  }
}
```

Only `accounts` is required for each person. The impact screens appear for the people with an entry: the audience screen always, and the globe, plugin and pulse screens when `sites`, `topPlugin` and `firstUse` are present. People without an entry simply do not get them. If the file does not exist the build continues without impact screens and writes a warning to the log. A file that is not valid stops the build with a message that names the field.

## Sign-in and administrators

The `auth` and `admins` keys are described in [Sign-in configuration](page:reference/sign-in-configuration).

## Reminders

`git-wrapped reminders --config config/wrapped.yml` prints how many days are left until `publish_on` and which reminder is due today (default: 30, 14, 7, 3, 2 and 1 days before). Use it in a scheduled workflow to open an issue and notify the administrators. See [Command line](page:reference/command-line).
