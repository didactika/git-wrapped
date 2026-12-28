# Reglas: arquetipos, modificadores e insignias

Los arquetipos, los modificadores y las insignias son datos. Los incluidos de serie se pueden ampliar o sustituir con un archivo YAML al que apunta `rules:` en su configuración.

```yaml
# config/rules.yml
badges:
  - id: night-shift
    icon: moon            # véase la lista de iconos más abajo
    rarity: 1             # 0 común, 1 rara, 2 épica, 3 legendaria, o "auto"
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

Añada `replace_defaults: true` para usar solo sus reglas. Una regla con el mismo `id` que una de serie la sustituye.

## Condiciones

`when` admite una métrica con `gte`, `gt`, `lte`, `lt` o `eq`, o una combinación con `all:` y `any:`. Una condición sin datos se ignora, nunca se considera falsa. Condiciones de curiosidades: `palindrome`, `sunday`, `newYear`, `christmas`, `newYearsEve`, `perseids`, `sameSecond`, `oneLineFix`.

## Métricas

`commits`, `streak`, `nightPct`, `dawnPct`, `weekendPct`, `prs`, `reviews`, `greenPct`, `langs`, `repos`, `activeDays`, `avgLines`, `deleteRatio`, `fixPct`, `reviewRatio`, `burst`, `network`, `firstReviewHours`, `pipelinesFixed`, `issuesClosed`, `additions`, `deletions`, `biggest`, `maxRepoCommits`, `monthsWith20`, `reach`, `conventionalPct`, `wip`, `maxMsgLen`, `pipelines`.

## Puntuación de un arquetipo

Cada arquetipo tiene una puntuación de 0 a 1: la media ponderada de sus métricas normalizadas (`invert: true` invierte una). La persona recibe el arquetipo con la puntuación más alta, y se añade un modificador cuando se cumple su condición. Los arquetipos cuyas métricas faltan por completo se ignoran.

## Iconos y emblemas

Iconos de insignias: `arrows`, `sun`, `spark`, `one`, `globe`, `book`, `check`, `tag`, `cal`, `triple`, `bolt`, `drops`, `eraser`, `moon`, `flame`, `star`, `crown`, `gift`, `key`.
Emblemas de arquetipos: `scalpel`, `compass`, `cathedral`, `garden`, `lighthouse`, `rosetta`, `fire`, `flask`, `clock`, `storm`, `bridge`, `strata`.