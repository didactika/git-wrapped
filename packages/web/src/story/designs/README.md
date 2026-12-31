# Designs

A design is a whole Wrapped: its own composition of every screen, its order, act names, headlines, palettes, motion. Each year of
an instance wears one, the same for everybody. A folder here is all it takes: nothing outside it changes.

```
designs/<id>/
  design.json       what the site needs without downloading the design
  index.ts          export default { screens, texts, background?, grounds?, acts?, music? } satisfies DesignModule
  screens/          one file per act, with a function (x: Ctx) => html for each of its screens; index.ts joins them into
                    the 19 screens (the type demands all of them); common.ts holds what several acts share
  art/              its drawings (optional)
  styles/           index.css, imported by index.ts, and one file per subject: the ground, the lettering, the screens,
                    phones, wide stages, motion. The order of the imports is the order of the cascade
  texts/es.json     replaces dictionary keys (headlines such as "s.commits.say", act names "act.<act>")
  texts/en.json     the same keys as the Spanish one
  music.ts          how the music of each screen sounds (audio/design/design.types.ts has the type), in the chunk of the design
```

Types that several files share go in a `<name>.types.ts` beside them.

`classic/` is the reference, and the look to stay away from. `designs.types.ts` has the types.

A design without `music.ts` plays the pieces of `audio/cues/` as `classic` does.

## design.json

`id` (the folder name), `since` (first year that may be dealt it; `0` for a design that ships with the first release; a later one
takes the following year, so no year already dealt moves), `name` `{es, en}`, two or three `palettes`, `lettering`, `background`,
`transition`, `motion` and `mark` (an SVG path in a 100 x 100 box, shown on the banner). Use `"own"` for the four traits and bring
them in `styles/`; the named values belong to `classic`.

**Palettes** have eight names that are roles, not hues: `ink`, `blue`, `violet` are the dark tones (grounds for light text);
`white`, `lemon`, `mint`, `pink`, `orange` are the light ones (text on the dark ones, grounds for `ink`). A paper or phosphor design
gives them its own tones. `test/story/designs/designs.test.ts` checks the contrast of every pair.

## Screens

- Every screen is `<article class="slide sl-<id>">` with `<div class="bgfx ybg">` (your `background()`) and your HTML. A screen
  meta (`../screens/index.ts`) gives its default colours as `--bgc`, `--fgc`, `--hi`, `--lo`; `grounds` changes them per screen.
- Split the HTML with `A` (text above), `V` (the visual) and `B` (text below) from `../../screens/parts`: on a phone they stack, on
  a wide stage `A` and `B` are the text column. Override that grid in your CSS for another composition.
- The shared style sheets style the class names of `classic`. Give your own markup your own class names.
- Scope all CSS to `:is(.story-wrap,.snap,.dt-layer)[data-design="<id>"]` (`.snap` is the image to share, `.snap-bg` its backdrop,
  `.dt-layer` the detail sheet, whose colours are `--tone-l`/`--tone-d`). The image to share has no animations: the resting state
  of every screen must be complete without them.
  Animate `transform` and `opacity` only, and write the reduced-motion rules. `.slide.on` is the screen shown.
- Sizes: `cqw` is relative to the pane (to the stage outside panes), `cqh` to the stage; `[data-mode="wide"]` on the stage is
  tablet and desktop.

## What the shared part gives, and every design uses

- Data comes in `x` (`x.s` statistics, `x.b` bundle, `x.t`, `x.n`, `x.d`, `x.design`). Escape every string with `esc`. Write
  numbers with `x.n` or `x.d`, or pass them to `x.t` as numbers: they are grouped as on the rest of the site.
  A screen without data is not in `x.b.slides`; a part without data must not be drawn, and the composition closes up.
- `data-d="<key>"` opens a detail (`dd(x, key)` writes it only if the view exists), `more()` is the "see more" button,
  `data-rove` gives a group arrow-key focus, `data-count` (`data-pre`, `data-suf`) counts up, `data-replay` replays on press.
  Pressable things are `<button type="button">` with an accessible name.
- **Badges:** `badgeCells(x)` (or `x.b.profile.badges` and `lockedBadges(x)`): every badge, the ones not earned in grey, each with
  its `data-d="badge:<id>"`. Name them with `badgeName(x, b)`: a secret one is never named.
- **Network:** `collaborators(x)` gives `closeness` from 1 (the first) down to 0.12 (the last), never equal for two people. Distance or strength must show it, in a
  form of your own. Each one keeps `data-d="person:<login>"`.
- `calendarHtml`, `clockHtml`, `waffle`, `netHtml`, `traits` and `figureSvg` (`../../shared/figures`) may be used or redrawn.
- Optional hooks of the player: `svg.gauge[data-drag]` with `g.needle[data-angle]` and `.ro` (draggable needle), `canvas.print` and
  `canvas.conf` (drawn by the player when present), `.fig` (the figure answers a press). Without them nothing happens.

## Order

`acts: [{ act, screens: [...] }]` names every screen once, `open` first and `share` last. `act` is a number of the dictionary
(`act.0`…) or a name of your own with `act.<name>` in both text files.

## Check

```
node packages/cli/dist/cli.js demo --out dist-demo && node scripts/dev/serve.ts dist-demo 8080 &
node scripts/e2e/layout/layout.ts http://localhost:8080 --design <id>    # 6 widths, es and en, full, sparse and stress data
node scripts/dev/design-sheet.ts http://localhost:8080 <id>           # contact sheet at 1440 and 390
```

The demo and development builds accept `?design=<id>` in the address. `scripts/ci/ci.sh` must pass.
