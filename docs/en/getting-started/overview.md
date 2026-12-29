---
title: "Overview"
summary: "What git-wrapped is, who uses each part of it, the editions, and the words this documentation uses."
order: 10
---

git-wrapped turns the history of your repositories into a year in review. A build reads GitHub, GitLab, Bitbucket, Gitea, Forgejo, Codeberg, Gogs, Azure DevOps, SourceHut, Gerrit or any git repository (see [Platforms](page:reference/platforms)), computes the figures of each person and writes a static site. People sign in to that site and see only their own Wrapped.

## Who uses what

| Reader | What they do | Start with |
|---|---|---|
| A person who contributes | Signs in, opens their story, looks at their years and statistics, updates their data from their GitHub account. | [First access](page:getting-started/first-access) |
| An administrator | Sees everyone who contributed, chooses which data is read, designs badges, decides how people sign in and publishes the site again. | [Roles and demo](page:concepts/roles-and-demo) |
| The person who deploys it | Publishes the site with a GitHub Action, Docker, Docker Compose, Kubernetes or Helm, creates the credentials and runs the sign-in service. | [Quick start](page:getting-started/quick-start) |

## The parts

| Part | What it does |
|---|---|
| Build (`git-wrapped build`) | Reads the sources, joins the accounts of each person, computes statistics, archetypes and badges, encrypts if asked and writes the site. |
| Site | A static web application. After signing in it shows the cover, the story, the journey and, for administrators, the administration area. |
| Sign-in service | A small service that exchanges the GitHub sign-in code for a token and delivers personal keys on encrypted instances. Optional: it is needed for GitHub sign-in and for encrypted instances. |
| Synchronisation | The scheduled task that rebuilds and publishes the site on your own servers. On GitHub Pages it is the workflow you already have. |

## Editions

| Edition | What it adds |
|---|---|
| `community` | Everything about git: volume, rhythm, code, collaboration, archetype and badges. |
| `team` | Impact screens (audience, reach, most used plugin, pulse) for people who have impact data, and team badges. See [Editions](page:concepts/editions). |

## Words used here

| Word | Meaning |
|---|---|
| Wrapped | The year in review of one person for one period: a story of up to 23 screens. |
| Period | The span a Wrapped covers: a calendar year, the last 12 months, a half year, a quarter, three years or a custom span. |
| Instance | One published site with its configuration, for example the one of your organization. |
| Archetype | The profile that fits a person best, for example Firefighter or Cartographer, with a modifier such as "by night". |
| Badge | A recognition earned by meeting a rule, with a rarity from common to legendary. |
| Personal link | An address ending in `#u=…&k=…` that opens one person's encrypted Wrapped. |
| Demo | A site with fictional data in which you choose a role, not a person. |
