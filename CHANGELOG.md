# Changelog

Notable changes of git-wrapped, taken from the merged pull requests. The project follows [semantic versioning](https://semver.org/).

## Unreleased

### Fixed

- With the keyboard, the people of the collaboration map open their detail, and a screen reader now finds them.
- A detail sheet with nothing to press can be scrolled with the keyboard.
- In the list of repositories of a source, one press of Escape closes the dialog.
- The language menu says the code it shows as part of its name; the legend of the charts is read as a list.
- Contrast: the current page of the administration menu, the pending changes, providers that are off, the activity grid of the dashboard and the formats of the share sheet.
- A webhook that fails no longer holds back the other notices of the same run.
- `git-wrapped reminders` counts from the day in the `timezone` of the instance, not the day in UTC.

## 1.3.0

### Changed

- The commits of every branch are now counted in GitHub, GitLab and remote or local git repositories, not only those of the default branch. Each piece of work counts once: commits already merged through a pull or merge request (also by squash or rebase) and cherry-picked copies are not counted again, and the branches of Dependabot, Renovate and generated pages are left out. At most 300 branches of a repository are read, the most recently changed first; a build makes more requests than before.
- Archived repositories are now read by default.
- These two defaults change the figures. To go back, set `branches: default` and `archived: false` under `repos` in a source (`branches: default` on the source itself for `git` and `git-remote`). The administration has a switch for each.
- Years already archived keep their figures and the build reports them as computed with an earlier version of the statistics. Run a build with `--rebuild-years` to compute them again while the sources exist.
- Azure DevOps: disabled repositories are always left out, because they cannot be read.

## 1.2.0

### Changed

- The music of the story now follows the design of the year: each of the nine designs has its own instruments, rhythms, tempo and space for every screen; the first design sounds as before.
- The code is organised by feature, the project scripts are TypeScript and CI checks the formatting. The images, commands and configuration of an instance do not change; for contributors, `scripts/ci.sh`, `scripts/check-images.sh` and `scripts/release.sh` are now in `scripts/ci/` and `scripts/release/`.

### Fixed

- A story whose design cannot be downloaded no longer stays blank: it is tried once more and then the page says that the Wrapped could not be loaded.
- Administration: in the editor of badges, each sample of the shape picker is centred in its button; on narrow buttons it shrinks instead of overflowing to the right.
- On a touch phone, a tap on the cross right after a quick swipe through the story is no longer lost.
- In Safari, the image to share comes out at its full size and with its text.
- In Safari, a first visit no longer announces a new version.
- On a phone, the dialogs of the administration open above the bars of the site, so that their buttons can be pressed.
- On a phone, a large collection of badges no longer pushes the note below it under the pause button.
- On a phone on its side, a swipe over the badges that starts upwards or downwards moves on; only a collection that has to be scrolled keeps the finger for scrolling.

## 1.1.0

### Added

- Administration: a new editor of badges and archetypes. A live preview draws the rule as the story of the chosen year will show it, earned or not, and says who would earn it and what somebody close still lacks. It offers twelve templates of each kind, texts by language, people granted by hand and a button to duplicate a rule. Conditions are written as sentences, with groups and negation. On narrow screens the preview is a compact strip that opens in full when pressed. The editor is loaded when it is first opened.
- Your own badges and archetypes have many more options: 110 icons grouped by category, eight badge shapes, a colour of the palette, 30 archetype figures and images of your own (PNG, JPEG or WebP; up to 24 of 256 × 256 pixels and 40 KB each). An image reaches only the Wrapped of those whose screens show it.
- New conditions: between two values, groups inside groups, negation, a date, a day of the week, a range of hours and fourteen more measures.
- A badge can be limited to some years or granted by hand to chosen people, and an archetype can require a minimum.
- Credentials of the sources can be typed in the administration where it saves its settings. They are stored encrypted: the sign-in service has only the public key and can never read them, and the build opens them with the private one. The environment keeps working as before and wins over a saved value. This is off until `CREDENTIALS_PUBLIC_KEY` and `CREDENTIALS_PRIVATE_KEY` are set; `git-wrapped credentials keys` creates the pair.

### Changed

- A badge not earned says what it takes in plain words (“at least 30 days”), with no signs, in the same wording as the editor of badges. A Wrapped published before keeps its text until it is built again.
- Administration: the note about the next build at the end of the Years page is gone.

### Fixed

- Administration: a reload right after a change no longer undoes it.
- Publishing after a save: the workflow of the settings repository names the branch of the instance (`BUILD_BRANCH`, `main` by default), so it no longer fails with “unable to determine default branch”. A push to another branch of the settings repository publishes nothing. Replace the copy of `publish.yml` in the settings repository with the one of this version.
- A rules file with `replace_defaults` and no archetypes no longer breaks the story: the screen of the archetype is left out, and the summary and the share picture do without it.
- Classic: an archetype name of one very long word fits its screen instead of being cut at the edge.
- Every badge shows its whole name, in every design: with many badges, on a low screen, on a phone on its side or beside the open side panel, names and marks were cut or had to be scrolled to. A collection too large for its screen is now laid out in more columns and with smaller marks, and at last with the marks alone, each name in its detail. Vinyl also cut a long name after three lines.
- Classic, magazine and terminal: on a phone, a badge name of one long word is hyphenated instead of broken anywhere.
- The pulse ring of the collaboration screen no longer takes the tap meant for the closest collaborator.
- Administration: the saving mark has a name for screen readers.
- The sheet with the steps to install the app, the language menu, the menus of actions and the panels of the journey take the focus as soon as they appear, not a moment later: on a slow device a key pressed at once could reach the page behind.

## 1.0.1

### Fixed

- The Wrapped keeps fitting the window when the browser is made narrower, lower or zoomed: the stage no longer stays at its old width, and its text and drawings are fitted again.
- Saving from the administration works on Cloudflare Workers: every request to the settings repository failed there as if GitHub could not be reached.
- A settings store that fails says at which step, and the administration says what can be done. A private key that cannot be read is answered as such a failure.
- `GET /health/settings` of the sign-in service says whether the saved settings can be read, so that a deployment can check it.
- The hint at the foot of a screen is left out where it would cover a button or a text of the screen.
- Magazine: on low stages the double rule under the section line stays clear of the share button.
- Poster: on a phone, badge names are no longer broken in the middle of a word.
- Cosmos: with the side panel open, long logins no longer push the headline over the list of collaborators.
- Vinyl: the words of the setlist are shown whole on a phone.
- Administration: the design of each year is labelled in full, and the selects of the column have one width.
- Demo: the address of a demo sign-in also works from a page of the administration.
- No error in the console in a browser that blocks service workers.

## 1.0.0

First release of git-wrapped: a year-in-review story for each person of a git team, built as a static site that you host.

### Added

- A story for each person: commits, rhythm, languages, collaboration, archetype, badges and images to share, with details inside every screen and a soundtrack. Each archetype has its own figure.
- Ten designs of the whole story, each with its own screens, order, headlines and palettes. Every year of an instance is given one, the same for everybody, and keeps it; the administration can choose another.
- A home, a journey through the published years, a statistics explorer and year comparison.
- Published years chosen with `years`: all, the last ones, from a year or one by one, and whether the following ones open by themselves.
- Sources: GitHub, GitLab, Bitbucket Cloud, Bitbucket Server / Data Center, Gitea, Forgejo, Codeberg, Gogs, Azure DevOps, SourceHut, Gerrit and any git repository, local or by URL. One person can join accounts of several platforms.
- Sign-in with GitHub, GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud or Azure DevOps through the included sign-in service, which runs as a Cloudflare Worker or a container.
- Encrypted instances, with one key for each person, delivered through personal links or the sign-in service.
- An administration area: dashboard, people, data selection, credentials and their state, published years, badge and archetype editor, sign-in providers and synchronisation. Changes are applied as a configuration file or a pull request, or saved by the administration itself in a private repository, a folder or a database.
- Your own archetypes and badges as YAML rules, and extension modules that add data, screens and rules.
- An archive that keeps closed years after their repositories are gone.
- Notices on GitHub or GitLab, and an optional webhook, when a year opens.
- Export to Neo4j, MongoDB, MySQL or PostgreSQL.
- A reusable GitHub Action, a container image, and self-hosting with Docker Compose, Kubernetes or Helm.
- A demonstration with fictional data: `git-wrapped demo`.
- Spanish and English, with more languages one file away. Light and dark themes, installable as an app, and link previews when the site is shared.
- User and technical documentation in English and Spanish.

### Security

- A strict Content Security Policy is generated with every build, and the build stops if a secret appears in its output.
- Encrypted instances publish only ciphertext and no list of people; the master secret is not written to the keys files.
- Sign-in matches accounts by a stable identifier, never by the part of an e-mail address before `@`.
- Workflows, actions and images are pinned, and the installation token of a GitHub App asks only for read access.

### Upgrading from the `main` branch

This part applies only to instances that already ran the `main` branch before this release. After upgrading, build the whole site again and, where the sign-in service is used, load the new `worker-accounts.json` into it, updating the service and the site together.

Requirements and configuration:

- Node.js 22.24 or later, and Docker Compose 2.24 or later, are required.
- A `_FILE` variable takes precedence over the variable itself, also for the database connections of `export`.
- `visibility: all` without `encrypt: true` needs `publish_private_data_unencrypted: true`.
- The impact option was replaced by extension modules.
- The container of the sign-in service is built from the root of the repository: `docker build -f auth/worker/Dockerfile .`.
- The Helm value `sync.keysOut` became `sync.keys`.

Encrypted instances and sign-in:

- Encrypted files have a new format bound to the file name.
- The GitHub Action and the self-hosted synchronisation do not publish an encrypted site without a fixed `WRAPPED_MASTER_KEY`.
- The administration role belongs to each account written in `admins`, not to the person. Write there every account that must administer.
- GitHub, GitLab, Gitea, Forgejo and Codeberg accounts receive a key only when their numeric identifier matches. A build with `--keys-out` and `auth.key_proxy` stops when a provider keeps failing to give the identifier of an account without `id`.
- An Azure DevOps account is recognised at sign-in only with `tenant` and `subject`, also on a site without encryption.

Data and figures:

- The site holds one light file for each person and one file for each published year. A tool that reads `data/people/` must follow the new format.
- Every date is counted in the configured time zone, pull requests and issues are selected by their last update, and nothing dated after the build is counted.
- GitLab reviews come from approvals and comments, GitLab forks are excluded by default and commit authors are assigned only on unambiguous evidence.
- `period.compare_previous` is honoured and is `true` when it is not set.
- Without `languages` the site lists English first (`[en, es]`). The interface in Spanish addresses people as "tú".
- The output of the command line, the synchronisation and the sign-in service is in English; the messages about the configuration are in English or Spanish (`--lang`, or `LANG`).
