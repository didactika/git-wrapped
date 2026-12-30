---
title: "Reglas"
summary: "El formato del archivo de reglas: insignias, arquetipos y modificadores, las condiciones, las métricas, los iconos y las insignias incluidas."
order: 30
---

Los arquetipos, los modificadores y las insignias son datos. Los incluidos de serie se pueden ampliar o sustituir con un archivo YAML al que apunta `rules:` en su configuración (véase [Reglas propias](page:guides/developers/custom-rules)).

```yaml
# config/rules.yml
badges:
  - id: turno-de-noche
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

Añada `replace_defaults: true` para usar solo sus reglas. Una regla con el mismo `id` que una incluida la sustituye.

## Condiciones

`when` admite una métrica con `gte`, `gt`, `lte`, `lt` o `eq`, o una combinación con `all:` y `any:`. Una condición sin datos se ignora, nunca se considera falsa. Condiciones de curiosidades: `palindrome`, `sunday`, `newYear`, `christmas`, `newYearsEve`, `perseids`, `sameSecond`, `oneLineFix`.

```yaml
when:
  all:
    - { metric: streak, gte: 14 }
    - { metric: activeDays, gte: 220 }
```

## Campos de una insignia

| Campo | Significado |
|---|---|
| `id` | Identificador. El mismo `id` que una insignia incluida la sustituye. |
| `icon` | Uno de los iconos de más abajo. |
| `rarity` | `0` común, `1` rara, `2` épica, `3` legendaria, o `auto`: se calcula según el porcentaje de personas de la instancia que la obtienen (menos del 10 % legendaria, menos del 25 % épica, menos del 50 % rara). |
| `when` | La condición. |
| `name`, `description` | Texto, o un mapa por idioma (`{ en: …, es: … }`). Si falta el idioma, se usa el inglés y después el identificador. |
| `secret` | `true` oculta la insignia hasta que se obtiene. |

## Insignias no conseguidas

Cada año de una persona conserva también las insignias del paquete que no consiguió, en el orden del paquete, con lo necesario para obtener cada una:

- La condición en palabras, en español e inglés, tal como la redacta el editor de insignias. Una métrica de un módulo conserva el nombre que le da el módulo.
- Por cada número de la condición, el valor alcanzado ese año y el objetivo. Los hitos del calendario no tienen número.
- Una insignia secreta solo indica que es secreta: ni su nombre ni su condición.
- Una insignia cuya condición no puede evaluarse, porque faltan los datos que necesita (no hay pipelines, o un módulo sin su archivo), se omite.

Solo se usan las cifras de la propia persona. Un año publicado antes de que se conservara esta información la recibe cuando se vuelve a generar.

## Métricas

`commits`, `streak`, `nightPct`, `dawnPct`, `weekendPct`, `prs`, `reviews`, `greenPct`, `langs`, `repos`, `activeDays`, `avgLines`, `deleteRatio`, `fixPct`, `reviewRatio`, `burst`, `network`, `firstReviewHours`, `pipelinesFixed`, `issuesClosed`, `additions`, `deletions`, `biggest`, `maxRepoCommits`, `monthsWith20`, `conventionalPct`, `wip`, `maxMsgLen`, `pipelines`.

Los [módulos](page:guides/developers/modules) pueden añadir métricas propias.

## Puntuación de un arquetipo

Cada arquetipo tiene una puntuación de 0 a 1: la media ponderada de sus métricas normalizadas (`invert: true` invierte una). La persona recibe el arquetipo con la puntuación más alta, y se añade un modificador cuando se cumple su condición. Los arquetipos cuyas métricas faltan por completo se ignoran. Los arquetipos tienen `emblem`, `color`, `rarity`, `name` y `description` igual que las insignias, y `score` como lista de `{ metric, weight, invert? }`.

## Iconos y emblemas

Iconos de insignias: `arrows`, `sun`, `spark`, `one`, `globe`, `book`, `check`, `tag`, `cal`, `triple`, `bolt`, `drops`, `eraser`, `moon`, `flame`, `star`, `crown`, `gift`, `key`.
Emblemas de arquetipos: `scalpel`, `compass`, `cathedral`, `garden`, `lighthouse`, `rosetta`, `fire`, `flask`, `clock`, `storm`, `bridge`, `strata`.

## Insignias incluidas

| Insignia | Regla | Rareza | Nota |
|---|---|---|---|
| Hora capicúa | Un commit a una hora capicúa, como las 12:21. | Común |  |
| Domingo de guardia | Un commit en domingo. | Común |  |
| Año nuevo | Un commit el 1 de enero. | Común |  |
| Del cero al cien | 100 commits en un solo repositorio. | Común |  |
| Mensaje de novela | Un mensaje de commit de más de 500 caracteres. | Común |  |
| Cero wip | Ningún commit «wip» en todo el periodo. | Común |  |
| Buen resumen | Todos sus commits siguen el formato convencional. | Común |  |
| Una línea | Un error cerrado con un cambio de una sola línea. | Rara |  |
| Guardián del verde | 95 % o más de pipelines en verde, con al menos 50 lanzados. | Rara |  |
| Pluma limpia | Más de 10.000 líneas borradas. | Rara |  |
| Revisión relámpago | Primera revisión en menos de 4 horas de media. | Rara |  |
| Racha de fuego | 30 días seguidos con actividad. | Épica |  |
| Mil y una noches | 1.001 commits en el periodo. | Épica |  |
| Los doce meses | Al menos 20 commits en cada mes. | Épica |  |
| Nochevieja | Un commit entre las 20:00 del 31 de diciembre y las 06:00 del 1 de enero. | Épica | Secreta hasta obtenerla |
| Papá Noel del código | Un commit el 25 de diciembre. | Rara | Secreta hasta obtenerla |
| Eco | Dos commits en el mismo segundo. | Épica | Secreta hasta obtenerla |
| Estrella fugaz | Un commit entre las 02:00 y las 04:00 del 12 de agosto. | Épica | Secreta hasta obtenerla |
