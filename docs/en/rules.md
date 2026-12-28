# Rules: archetypes, modifiers and badges

Archetypes, modifiers and badges are data. The built-in ones can be extended or replaced from a YAML file referenced by `rules:` in your configuration.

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

## Metrics

`commits`, `streak`, `nightPct`, `dawnPct`, `weekendPct`, `prs`, `reviews`, `greenPct`, `langs`, `repos`, `activeDays`, `avgLines`, `deleteRatio`, `fixPct`, `reviewRatio`, `burst`, `network`, `firstReviewHours`, `pipelinesFixed`, `issuesClosed`, `additions`, `deletions`, `biggest`, `maxRepoCommits`, `monthsWith20`, `reach`, `conventionalPct`, `wip`, `maxMsgLen`, `pipelines`.

## Archetype score

Each archetype has a score from 0 to 1: the weighted average of its normalised metrics (`invert: true` flips one). The person gets the archetype with the highest score, and a modifier is added when its condition holds. Archetypes whose metrics are all missing are ignored.

## Icons and emblems

Badge icons: `arrows`, `sun`, `spark`, `one`, `globe`, `book`, `check`, `tag`, `cal`, `triple`, `bolt`, `drops`, `eraser`, `moon`, `flame`, `star`, `crown`, `gift`, `key`.
Archetype emblems: `scalpel`, `compass`, `cathedral`, `garden`, `lighthouse`, `rosetta`, `fire`, `flask`, `clock`, `storm`, `bridge`, `strata`.