---
title: "Modules"
summary: "Add your own data, Wrapped screens, texts, detail views, music and badges with a module kept in the repository of your configuration."
order: 50
---

A module extends git-wrapped without changing it. It is a folder, a file or a package of the repository that holds the configuration, and it can add:

- data for each person, read from files of that repository;
- screens in the story, with their texts, detail views and music;
- badges, archetypes, modifiers and rule metrics.

## A minimal module

Create `modules/talks/index.ts`:

```ts
import { defineModule, esc, odo, paneA, rv } from '@git-wrapped/module-api';

export default defineModule({
  id: 'talks',
  name: { en: 'Talks', es: 'Charlas' },
  data: {
    inputs: { talks: { path: 'data/talks.json', optional: true } },
    provide: ({ inputs }) => ({ data: inputs.talks ? JSON.parse(inputs.talks) : {} }),
    demo: () => ({ talks: 12 }),
  },
  slides: [{
    id: 'talks', act: 3, after: 'pipes', colors: ['ink', 'white', 'lemon', 'mint'],
    when: [{ path: 'talks', gt: 0 }],
    html: (x) => {
      const { talks } = x.data as { talks: number };
      return paneA(`<p class="k fi">${esc(x.t('s.talks.k'))}</p>`
        + `<div class="huge" data-replay style="font-size:24cqw">${odo(talks, x.n)}</div>`
        + `<p class="say">${rv(esc(x.t('s.talks.say')), 0)}</p>`);
    },
  }],
  texts: {
    en: { 'act.3': 'On stage', 'slide.talks': 'Talks', 's.talks.k': 'Talks', 's.talks.say': 'talks given' },
    es: { 'act.3': 'En escena', 'slide.talks': 'Charlas', 's.talks.k': 'Charlas', 's.talks.say': 'charlas impartidas' },
  },
});
```

The module reads `data/talks.json`, a file that maps the identifier of each person (the one in `people`) to that person's data:

```json
{ "ana": { "talks": 7 } }
```

Enable it in `config/wrapped.yml`. Paths are relative to the working directory of the build, which is the root of the repository on the command line and in the GitHub Action (for self-hosted synchronisation, see [Self-hosted deployment](page:guides/developers/self-hosted-deployment)):

```yaml
modules: [./modules/talks]
```

Then build. `git-wrapped demo --out dist --modules ./modules/talks` shows the screen with the data of `data.demo`.

A module can receive its own options:

```yaml
modules:
  - path: ./modules/talks
    options: { file: ../data/talks.json }
```

An input that declares `option: 'file'` reads the path given in that option. The GitHub Action also accepts the `modules` input, with one path per line or separated by commas.

## What a module declares

| Field | Content |
|---|---|
| `id` | Lowercase letters, digits and hyphens, 2 to 31 characters. The data of the module for a person are at `stats.ext.<id>`. |
| `name`, `version` | Name shown to people and version of the module. |
| `data` | `inputs` (the files to read), `provide` (returns `{ data: { <person id>: … } }`) and `demo` (data of the fictional person). |
| `slides` | Screens: `id`, `act`, `after`, `colors`, `when` (the data the screen needs), `html`, and optionally `fx`, `cue`, `stagger`, `hits` and `interactive`. |
| `texts` | Texts by language. The title of a screen is `slide.<id>` and the name of an act is `act.<act>`. |
| `details` | Detail views by kind of key, opened from a screen. |
| `rules` | `badges`, `archetypes`, `modifiers` and `metrics`, in the format of [Rules](page:reference/rules). |
| `styles` | CSS of the module. The name of every `@keyframes` starts with the `id` of the module and a hyphen. |

A screen without `cue` plays the music of the commits screen. A screen whose `when` is not met is left out for that person.

## Data and periods

`provide` runs once for each period the site offers: the current one and each year of the history. It receives `period` (`start`, `end` and `label`, with dates as `YYYY-MM-DD`) and what it returns reaches only the Wrapped of that period. Return the data that belong to it and no entry for a person who has none; the screens, badges and figures of the module then do not appear in that period. A file whose figures refer to particular dates has to say which ones:

```ts
provide: ({ inputs, period }) => {
  // data/talks.json: { "from": "2026-01-01", "to": "2026-12-31", "people": { "ana": { "talks": 4 } } }
  const file = inputs.talks ? JSON.parse(inputs.talks) : null;
  return { data: file && file.from >= period.start && file.to <= period.end ? file.people : {} };
},
```

## Activity of the team

`provide` also receives `activity`: what each person did in that period, keyed by the identifier in `people`. It serves to compare a person with the team, for example to tell where they stand. People without commits, reviews or pull requests in the period have no entry.

**A module receives the activity of every person.** Whatever it returns for a person is published in the file of that person, so it must not return the values of other people, nor a list from which they can be read.

| Field | Content |
|---|---|
| `commits` | Commits, merges excluded. |
| `reviews` | Reviews given to others. |
| `pullRequests` | Pull and merge requests opened. |
| `activeDays`, `longestStreak` | Days with commits and the longest run of consecutive ones. |
| `repositories`, `languages` | Repositories worked on, and languages with at least 3 % of the changed lines. |
| `monthly` | Commits by month: `[{ month: 'YYYY-MM', commits }]`. |

It holds the totals each person's own Wrapped shows, with no repository names, messages or collaborators, and it is a copy: changing it has no effect on the build. For example, each person gets their own figure and the average of the team:

```ts
provide: ({ activity }) => {
  const all = Object.values(activity);
  const average = all.reduce((sum, a) => sum + a.commits, 0) / (all.length || 1);
  return { data: Object.fromEntries(Object.entries(activity).map(([id, a]) => [id, { commits: a.commits, average }])) };
},
```

## Limits and safety

- A module is code that is built into the site. Review it as any other dependency.
- The build compiles the modules into `modules.js` and `modules.css`, served by the site itself. The Content Security Policy of the site does not change.
- The data provider runs isolated: it has no network, no environment variables, no tokens and no access to files other than the declared inputs. The screens receive no session.
- Animation names are shared by every style sheet of the site, so each `@keyframes` in `styles` carries the name of its module, for example `talks-rise` in the module `talks`. The build stops at any other name.
- A module path must lie inside the working directory of the build.
- Storage of the browser, network requests and dynamic code are rejected.
- The data of one module for one person are limited to 64 KB, and each input file to 4 MB unless the module sets `maxBytes` (8 MB at most).
- Everything a module declares is validated. Identifiers cannot repeat those of git-wrapped or of another module, and texts cannot replace existing ones. Write every value into the HTML through `esc`.
