---
title: "Editions"
summary: "What the Community and Team editions show and how to give impact data to the Team edition."
order: 35
---

The edition is set with `edition` in the configuration, and `git-wrapped demo --team` builds the demo of the Team edition.

| | Community | Team |
|---|---|---|
| Story, rhythm, code, collaboration, archetype and badges | Yes | Yes |
| Impact screens: People reached, Reach around the world, Your most used plugin, Your code never sleeps | No | For each person who has impact data |
| Team badges, such as Cosmopolitan and Great hall | No | Yes |

Impact figures do not come from git. A provider writes them to a JSON file that maps each person to their audience (accounts, teachers, students), reach (sites, countries, courses, actions), most used plugin and first and last use. `impact` in the configuration points to that file. The format is in [Impact data](page:reference/configuration#impact-data).

A person without an entry in the file does not get the impact screens, and the rest of their Wrapped is unchanged.
