---
title: "Rules"
summary: "The format of the rules file: badges, archetypes and modifiers, the conditions, the metrics, the icons and the built-in badges."
order: 30
---

Archetypes, modifiers and badges are data. The built-in ones can be extended or replaced from a YAML file referenced by `rules:` in your configuration (see [Custom rules](page:guides/developers/custom-rules)).

```yaml
# config/rules.yml
badges:
  - id: night-shift
    icon: moon            # see the icon list below
    rarity: 1             # 0 common, 1 rare, 2 epic, 3 legendary, or "auto"
    name: { en: Night shift, es: Turno de noche }
    description: { en: At least 40 % of commits at night, es: Al menos el 40 % de commits de noche }
    when: { metric: nightPct, gte: 40 }
archetypes:
  - id: reviewer
    emblem: lighthouse
    color: blue
    rarity: 0
    name: { en: Reviewer, es: Revisora }
    score:
      - { metric: reviewRatio, weight: 1 }
```

Add `replace_defaults: true` to use only your rules. A rule with the same `id` as a built-in one replaces it.

## Conditions

`when` takes a metric with one of `gte`, `gt`, `lte`, `lt`, `eq`, or a combination with `all:` and `any:`. A condition whose data is missing is ignored, never treated as false. Trivia conditions: `palindrome`, `sunday`, `newYear`, `christmas`, `newYearsEve`, `perseids`, `sameSecond`, `oneLineFix`.

```yaml
when:
  all:
    - { metric: streak, gte: 14 }
    - { metric: activeDays, gte: 220 }
```

## Badge fields

| Field | Meaning |
|---|---|
| `id` | Identifier. The same `id` as a built-in badge replaces it. |
| `icon` | One of the icons below. |
| `rarity` | `0` common, `1` rare, `2` epic, `3` legendary, or `auto`: computed from the share of people in the instance who earn it (under 10 % legendary, under 25 % epic, under 50 % rare). |
| `when` | The condition. |
| `name`, `description` | Text, or a map by language (`{ en: …, es: … }`). If the language is missing, English is used, then the identifier. |
| `secret` | `true` hides the badge until it is earned. |

## Badges not earned

Each year of a person also keeps the badges of the pack that were not earned, in the order of the pack, with what it takes to earn each one:

- The condition in words, in English and Spanish, as the badge editor words it. A metric of a module keeps the name the module gives it.
- For each number of the condition, the value reached that year and the target. Calendar events have no number.
- A secret badge says only that it is secret: neither its name nor its condition.
- A badge whose condition cannot be evaluated, because the data it needs are missing (no pipelines, or a module without its file), is left out.

Only the figures of the person are used. A year published before this information was kept receives it when it is built again.

## Metrics

`commits`, `streak`, `nightPct`, `dawnPct`, `weekendPct`, `prs`, `reviews`, `greenPct`, `langs`, `repos`, `activeDays`, `avgLines`, `deleteRatio`, `fixPct`, `reviewRatio`, `burst`, `network`, `firstReviewHours`, `pipelinesFixed`, `issuesClosed`, `additions`, `deletions`, `biggest`, `maxRepoCommits`, `monthsWith20`, `conventionalPct`, `wip`, `maxMsgLen`, `pipelines`.

[Modules](page:guides/developers/modules) can add metrics of their own.

## Archetype score

Each archetype has a score from 0 to 1: the weighted average of its normalised metrics (`invert: true` flips one). The person gets the archetype with the highest score, and a modifier is added when its condition holds. Archetypes whose metrics are all missing are ignored. Archetypes have `emblem`, `color`, `rarity`, `name` and `description` as badges do, and `score` as a list of `{ metric, weight, invert? }`.

## Icons and emblems

Badge icons: `arrows`, `sun`, `spark`, `one`, `globe`, `book`, `check`, `tag`, `cal`, `triple`, `bolt`, `drops`, `eraser`, `moon`, `flame`, `star`, `crown`, `gift`, `key`.
Archetype emblems: `scalpel`, `compass`, `cathedral`, `garden`, `lighthouse`, `rosetta`, `fire`, `flask`, `clock`, `storm`, `bridge`, `strata`.

## Built-in badges

| Badge | Rule | Rarity | Note |
|---|---|---|---|
| Palindrome hour | A commit at a palindrome time such as 12:21. | Common |  |
| Sunday duty | A commit on a Sunday. | Common |  |
| New Year | A commit on 1 January. | Common |  |
| Zero to a hundred | 100 commits in a single repository. | Common |  |
| Novel-length message | A commit message over 500 characters. | Common |  |
| No wip | No «wip» commits all period. | Common |  |
| Tidy | Every commit follows the conventional format. | Common |  |
| One line | A bug closed with a one-line change. | Rare |  |
| Green guardian | 95 % or more green pipelines out of at least 50. | Rare |  |
| Clean pen | More than 10,000 lines deleted. | Rare |  |
| Lightning review | First review in under 4 hours on average. | Rare |  |
| Fire streak | 30 days in a row with activity. | Epic |  |
| A thousand and one nights | 1,001 commits in the period. | Epic |  |
| All twelve months | At least 20 commits in each month. | Epic |  |
| New Year's Eve | A commit between 20:00 on 31 December and 06:00 on 1 January. | Epic | Secret until earned |
| Santa of code | A commit on 25 December. | Rare | Secret until earned |
| Echo | Two commits in the same second. | Epic | Secret until earned |
| Shooting star | A commit between 02:00 and 04:00 on 12 August. | Epic | Secret until earned |
