# Administration

Open **Administration** in the header.

On a demo instance it is a sandbox: nothing you change is saved. On a real instance the same screens build the configuration, and you save it by committing `config/wrapped.yml` to your repository, which gives you history and review.

## Data selection

Choose the period (calendar year, last 12 months, or from any day and month going back any number of months), the day the Wrapped is generated, whether to read public repositories only or everything, the GitHub organization, the GitLab host and groups, include and exclude patterns, and whether archived repositories and forks are included. The page validates the result against the same schema the build uses and shows the YAML to copy.

## Dashboard

**Dashboard** lists every person who has contributed to the selected projects, whether active, past or occasional. Filter by project, by starting month and by person. It shows totals, commits by month and a table. People are listed alphabetically. Commit volume is not a measure of the value of anyone's work, so there is no ranking.

## Badge and archetype studio

Pick a metric, a condition and a value. The studio shows how many people in the instance would earn the badge, the rarity that results, and the YAML to put in your rules file. See [Rules](rules.md).

## Reminders

Set `publish_on` and run `git-wrapped reminders` in a scheduled workflow to be warned 30, 14, 7, 3, 2 and 1 days before.