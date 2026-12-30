---
title: "Configuration"
summary: "Every option of config/wrapped.yml: general keys, sources, people and accounts, modules and reminders."
order: 10
---


The file is YAML and is validated when you build. An invalid file stops the build with a message that names the field.

| Key | Default | Meaning |
|---|---|---|
| `title` | `Wrapped` | Name shown in the header. |
| `languages` | `[en, es]` | Languages offered to visitors. A language is offered only if its file exists. |
| `timezone` | `UTC` | Time zone used for hours, days and weekdays, for example `Europe/Madrid`. |
| `story.slide_seconds` | `10` | Seconds a normal screen of the story stays before the next one, a whole number from 4 to 30. Screens with more to read stay longer in proportion. The time counts from the moment the screen has arrived. The **Pace of the Wrapped** of the [Settings and screens](page:guides/administrators/settings-and-screens) page sets it. |
| `period.mode` | `calendar-year` | `calendar-year`, `rolling-12-months`, `half-year`, `quarter`, `three-years` or `custom`. |
| `period.year` | by the date | Year for the calendar-based modes. |
| `period.rollover` | `02-01` | With `calendar-year` and no `period.year`: day and month (`MM-DD`) on which the new year becomes the current one (see [Change of year](page:concepts/how-it-works#change-of-year)). |
| `period.start` and `period.months` | none | With `custom`: start day and month (`MM-DD`, a day that exists every year) and how many months it covers. |
| `period.compare_previous` | `true` | The **Compare with the previous period** switch of the Data page. With `false` no screen compares with an earlier period: statistics, year comparison, detail panels, the change of the dashboard and the shared images. A period that is still running is compared with the same span of the year before, never with the whole year. Comparisons inside one period, such as one month with the month before, stay. |
| `settings.dir` | none | Folder with the settings [saved from the administration](page:guides/developers/self-hosted-deployment#saving-from-the-administration), relative to `wrapped.yml`. Their values replace those of this file. A folder outside that of the configuration must be the one of the variable `SETTINGS_DIR`. |
| `publish_on` | none | Day and month (`MM-DD`) on which the Wrapped is generated. Used by `git-wrapped reminders`. |
| `visibility` | `public` | `public` reads public repositories only. `all` reads everything the token can read. |
| `publish_private_data_unencrypted` | `false` | Required with `visibility: all` and `encrypt: false`: confirms that the site publishes, in readable files, the names of private repositories and commit messages (see [Privacy and access](page:concepts/privacy-and-access)). |
| `people_mode` | `all-contributors` | `all-contributors` creates a Wrapped for everyone with contributions. `list` only for `people`. |
| `settings` | none | `{ dir }`: the folder, relative to the configuration file, of the [settings store](page:guides/developers/settings-store). Its values apply over those of this file. |
| `archive` | off | `{ dir }`: keeps what was computed about each closed year in that folder, relative to the configuration file (see [Keep the closed years](page:guides/administrators/keep-the-years)). Only with `calendar-year` and `history: all`. |
| `history` | `all` | `all` loads the whole history so visitors can see several years. `period` loads only the chosen period. |
| `years` | none (every year) | Which years are published (see [Published years](#published-years)). Only with `calendar-year`. |
| `people` | `[]` | People with several accounts or aliases (see below). |
| `exclude` | `[]` | Logins that must not get a Wrapped. A name applies to the accounts with that login on every platform; for a login that is an e-mail address, the part before `@` also applies. |
| `rules` | none | Path to a YAML file with your own badges and archetypes (see [Rules](page:reference/rules)). |
| `modules` | `[]` | Modules that add data, screens and rules: a path of the repository, or `{ path, options }` (see [Modules](page:guides/developers/modules)). |
| `encrypt` | `false` | Encrypt each person's data with their own key (see [Privacy and access](page:concepts/privacy-and-access)). |
| `demo` | `false` | Marks the whole site as a demo with fictional data: a banner says that changes stay in the browser tab and are not sent anywhere. Without `sources`, `build` creates an invented team and an example person with a different year since 2022. Used by `git-wrapped demo`. |
| `demo_user` | `false` | Adds a fictional person to an instance with real data. |
| `domain` | none | Writes a `CNAME` file for a custom domain on GitHub Pages. |
| `url` | from `domain` | Public address of the site, such as `https://example.org/wrapped/`. With it, a shared link shows a preview image. |
| `auth` | none | Sign-in providers and the key service (see [Sign-in configuration](page:reference/sign-in-configuration)). |
| `analytics` | none | Optional export to a database (see [Database export](page:reference/analytics)). |
| `admins` | `[]` | Logins that receive the administration role after signing in: `login` for a github.com account, `host/login` for any other. Only the listed account receives the role, not the other accounts of the same person. |
| `admin_by_link` | `false` | Encrypted instances only. When `true`, the personal link of a person with an account in `admins` also opens the administration area. Use it to start administering before sign-in is configured: see [Administer with a personal link](page:guides/administrators/configure-sign-in). |
| `personal_links` | `true` | Encrypted instances only. With `false` there are no personal links: the only way in is a sign-in provider with the key service. See [Turn off personal links](page:guides/administrators/configure-sign-in). |
| `notifications` | none | Where the notices that a year is open are posted (see [Notices](#notices)). Only with `calendar-year`. |
| `notify` | off | `{ enabled, except_years }`: the switch of the notices and the years that are not announced. |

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

A person is recognised by their user name on each platform, not by their email; on Bitbucket Cloud the `login` is the `account_id`, and an Azure DevOps account also takes `tenant` and `subject`, which recognise the person when they sign in; a GitHub, GitLab, Gitea, Forgejo or Codeberg account takes an optional `id`, the numeric identifier of the user, which stops a released user name from passing to somebody else (see [Encrypted instance](page:guides/developers/encrypted-instance)). The page of each [platform](page:reference/platforms) gives the details. When someone has accounts on several platforms or instances, list them once:

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: github, login: ana-dev }
      - { platform: gitlab, host: gitlab.example.com, login: ana.perez }
      - { platform: codeberg, login: ana }
```

`platform` accepts any of the source types. `host` is required for the platforms without a server of their own: Bitbucket Server, Gitea, Forgejo, Gogs and Gerrit. Bots are recognised by the conventions of each platform (names that end in `[bot]`, `-bot` or `_bot`, that start with `bot-`, and the known automation accounts) and get no Wrapped. The build log names the accounts left out; to keep one that belongs to a person, add it to `people`. E-mail addresses are never published: an account that is an address appears as the part before `@`.

On GitLab, commits carry a name and an email but not a user. How they are assigned is described in [GitLab](page:reference/platforms/gitlab). A name or email that two people of `people` list in `aliases` is not assigned to either. Authors that cannot be matched are listed in the build log.

## Published years

```yaml
years:
  open: []              # or "all", [2023, 2024], { last: 3 } or { from: 2020 }
  automatic_from: 2027  # from this year on, each one opens by itself
  closed: []            # never published
```

Without the `years` key every year with activity is published, and the build says so. With it, a year is published when it is in `open`, or when it is `automatic_from` or later and its generation day has arrived, and it is not in `closed`. The generation day is `publish_on` of that year (of the following year when that day comes before `period.rollover`); without `publish_on`, 1 January of the following year, in the time zone of the instance. `{ last: n }` counts back from the current year. `git-wrapped init` writes `open: []` with `automatic_from` set to the following year, so a new instance publishes nothing until then or until you list years in `open`.

A year that is not published appears in no file of the site: not in the Wrapped, the list of people, the summary of the administration or the data of the modules, and no screen compares with it. A year opens or closes with the next build.

On an encrypted instance, a person with an account in `admins` also receives a preview of their own hidden years, which only their key opens. An instance without encryption has no preview. The demonstration site and the demonstration person show every year.

## Modules

```yaml
modules:
  - ./modules/talks
  - path: ./modules/other
    options: { file: ../data/other.json }
```

The format of a module is described in [Modules](page:guides/developers/modules).

## Sign-in and administrators

The `auth` and `admins` keys are described in [Sign-in configuration](page:reference/sign-in-configuration).

## Reminders

`git-wrapped reminders --config config/wrapped.yml` prints how many days are left until `publish_on` and which reminder is due today (default: 30, 14, 7, 3, 2 and 1 days before). Use it in a scheduled workflow to open an issue and notify the administrators. See [Command line](page:reference/command-line).

## Notices

The notices say that the Wrapped of a year is open (see [Be told when a year opens](page:guides/be-told-when-a-year-opens)). They are sent only when `notifications` is configured **and** `notify.enabled` is `true`; both are absent by default. The switch and the years left out can also be changed on the **Settings and screens** page of the administration.

```yaml
notifications:
  site_url: https://wrapped.example.org/
  channels:
    - type: github-issue          # repository: owner/name (by default, that of the workflow)
    - type: gitlab-issue
      host: gitlab.example.com
      project: group/notices
    - type: webhook               # address in WRAPPED_WEBHOOK_URL
notify:
  enabled: true
  except_years: [2027]
```

- **Subscribing.** Each year that is still closed gets an issue. A person who subscribes to it is told when the year opens; unsubscribing stops it. An account that can open the repository or project of the issues is required.
- **What is sent.** The year and `site_url`, and nothing else.
- **Once.** The posted comment is the record of what was sent. A year that was already open when the notices were switched on is never announced.
- **Term.** A year is announced on its generation day or in the seven days that follow. If the notices are off during that time, or the year is opened later, no notice is sent for it.
- **Webhook.** A Slack or Mattermost incoming webhook. It is sent once, from the first issue channel, and is not repeated if it fails.
- **Verification.** When the identity of the token, its role or the record cannot be verified, nothing is sent.
- **Watchers.** Whoever watches the repository or project receives the notifications of the platform for its issues. A repository used only for notices avoids it.

| Channel | Credential |
|---|---|
| `github-issue` | The token of the workflow with `issues: write`, or that of a GitHub App with “Issues: read and write” installed only on the repository of the issues. Personal tokens are refused. |
| `gitlab-issue` | A project access token with the role Guest and the scope `api`, in `GITLAB_NOTIFY_TOKEN`. Personal tokens are refused. |
| `webhook` | Its address, in `WRAPPED_WEBHOOK_URL`. |

Run `git-wrapped notify` after each publication. The job for GitHub Actions is in `deploy/github/notify.yml` and the one for GitLab CI in `deploy/gitlab/notify.gitlab-ci.yml`. `git-wrapped notify --config config/wrapped.yml --dry-run` prints what would be sent and contacts nobody.
