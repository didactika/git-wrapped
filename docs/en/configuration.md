# Configuration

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
| `exclude` | `[]` | Logins that must not get a Wrapped. |
| `rules` | none | Path to a YAML file with your own badges and archetypes (see [Rules](rules.md)). |
| `encrypt` | `false` | Encrypt each person's data with their own key (see [Privacy and access](privacy-and-access.md)). |
| `demo_user` | `false` | Adds a fictional person to an instance with real data. |
| `domain` | none | Writes a `CNAME` file for a custom domain on GitHub Pages. |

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

`include` and `exclude` accept `*` as a wildcard and are matched against the repository name.

## People and accounts

A person is recognised by their user name on each platform, not by their email. When someone has accounts on several platforms or instances, list them once:

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: github, login: ana-dev }
      - { platform: gitlab, host: gitlab.example.com, login: ana.perez }
```

On GitLab, commits carry a name and an email but not a user. They are matched with the project members and with `aliases` (names or emails). Authors that cannot be matched are listed in the build log.

## Reminders

`git-wrapped reminders --config config/wrapped.yml` prints how many days are left until `publish_on` and which reminder is due today (default: 30, 14, 7, 3, 2 and 1 days before). Use it in a scheduled workflow to open an issue and notify the administrators.