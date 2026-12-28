# Administration

Administrators see **Administration** after signing in. An account is an administrator when its login is in `admins` in the configuration (`login` for GitHub, `host/login` for GitLab) or when the key service says so. A person who is also an administrator switches between **My Wrapped** and **Administration** in the top bar.

On the demo, **Enter as administration (demo)** opens the same area over a synthetic organization. Nothing is saved there.

The area has five tabs: **Overview**, **Data selection**, **Badges and archetypes**, **Sign-in** and **Sync**. The tabs that edit the configuration end in the same panel: the YAML to apply, with three ways to apply it.

- **Copy** or **Download** the YAML and paste it into `config/wrapped.yml`.
- **Open a pull request**: with your own GitHub session the page creates a branch, changes the configuration file in the repository named by `repository` and opens a pull request. Nothing is merged without your review. The first time, GitHub asks you to approve the `repo` permission.

## Overview

Everyone who has contributed to the selected projects, whether active, past or occasional. Filter by project, by starting month and by name (the search suggests names as you type). It shows totals, commits by month and a sortable table with a pager. Select a month or a person to see the details in the panel next to the list; the arrows in the panel move to the previous or next item. People are listed alphabetically. Commit volume is not a measure of the value of anyone's work, so there is no ranking.

## Data selection

Choose the period (calendar year, last 12 months, or from any day and month going back any number of months), the day the Wrapped is generated, whether to read public repositories only or everything, the GitHub organization, the GitLab host and groups, include and exclude patterns, and whether archived repositories and forks are included. Each field validates as you type. The page checks the result against the same schema the build uses.

## Badge and archetype studio

Pick a metric, a condition and a value. The studio shows how many people in the instance would earn the badge, the rarity that results, and the YAML to put in your rules file. See [Rules](rules.md).

## Sign-in

Decide which sign-in buttons the login screen shows. Each provider can be switched on or off, renamed (the text of its button), moved up or down, and removed. Add a GitLab of your own with its host and client ID, or add GitHub with the address of its sign-in service. Fields validate as you type, **Check connection** tests that an address answers, and **How the login looks** previews the buttons. The page also shows the redirect address to register in each provider's application. Only providers that are switched on and complete appear on the login screen; if none is configured, the screen tells administrators so.

## Sync

**Sync now** starts the publication workflow (`workflow_dispatch`) of the repository named by `repository` and `workflow`, with your own GitHub account. It needs write access to the repository; the first time, GitHub asks you to approve the `repo` permission.

## Reminders

Set `publish_on` and run `git-wrapped reminders` in a scheduled workflow to be warned 30, 14, 7, 3, 2 and 1 days before.
