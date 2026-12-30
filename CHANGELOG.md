# Changelog

Notable changes of git-wrapped, taken from the merged pull requests. The project follows [semantic versioning](https://semver.org/).

## Unreleased

### Changed

- The main screens of the story have three compositions each, chosen by the year; which screens are dark changes too. Every badge of the year is on the badges screen, each archetype has its own fixed figure in place of the crystal, and the digits of the year are no longer clipped.

## 1.0.0

First release: a story for each person, their years and statistics, an administration area, custom rules and modules, eleven git platforms and any git repository, encrypted instances and self-hosting. The entries below include what changed for those who already ran the `main` branch.

### Changed

- A demonstration site no longer offers to sign in with a personal link, and its history names its first version in the language of the page.
- The administration of an encrypted instance with personal links and no sign-in provider no longer says that nobody can sign in.
- The home, the journey and the comparison work with any number of published years. From five years on a menu chooses the year, the newest first; the journey starts with the latest five; with one year there is no selector and no comparison. The browser loads only the year it shows. Before the first year is published, the home welcomes the person and says when the Wrapped will appear.
- Each card of "Your year in figures" opens its detail, and the loading screen has the shape of the page that follows.
- A personal link without the administrator role that asks for the administration is sent to the home at once, instead of waiting on an empty screen until the Wrapped has loaded.
- The site holds one light file per person, with a summary of each published year, and one file per year that the browser loads from it. There is no longer a limit of twelve years. A tool that reads `data/people/` must follow the new format; rebuild the whole site after upgrading.
- Each year has its own look, taken from the year alone and fixed for ever: colours, the lettering of its number, background, change between screens, motion of the texts and order of the screens. The story and the banner of the home use it; neighbouring years never share a trait.
- On computers and tablets the story uses the height of the window: the screen previews below it are now one thin line of segments, and the close button of a panel stays in a fixed header, clear of the scroll bar.

### Added

- A shared link shows the title of the site, a description and, when the public address is known (`url` or `domain`), a preview image (Open Graph and Twitter tags).
- A site with `demo: true` and no sources is built with an invented team and an example person whose years, from 2022, tell different stories.
- The container of the sign-in service can also save what the administration edits in a folder of a volume (`SETTINGS_DIR`) or in a database (`SETTINGS_DATABASE_URL`: PostgreSQL, MySQL, MariaDB or MongoDB), only one of the places at a time; `settings pull` brings them from the database to a build, and the self-hosted synchronisation publishes again after a save. Off by default.
- Notices that a year is open (`notifications` and `notify`, off by default): people subscribe to the issue of the year on GitHub or GitLab, with an optional webhook; `git-wrapped notify` posts it once, within seven days of the generation day of the year, and `--dry-run` shows what it would send.
- The administration can keep what it edits in a store of its own, a private repository on GitHub: the sign-in service saves there (`/admin/*`), the build reads it with `settings: { dir }`, and `settings export` and `settings import` move the values out of the configuration and back. Without a store nothing changes. The container of the sign-in service is now built from the root of the repository: `docker build -f auth/worker/Dockerfile .`.
- With a settings store the administration saves by itself, asks for a confirmation and a recent sign-in to change who can see what, and keeps a history from which earlier settings are restored.
- `personal_links: false` turns personal links off on an encrypted instance: none is written or offered, earlier ones open nothing after the next publication, and the key service needs the new `worker-accounts.json`.
- `archive` (off by default) keeps what was computed about each closed year, so it outlives its repositories and credentials; a year computed when not everything could be read is marked and replaced later: in GitHub Actions in the branch `wrapped-archive` (see `deploy/github/wrapped-with-archive.yml`), self-hosted in a private volume. `--rebuild-years`, `--force` and `--forget` rebuild and delete, and the **Years** page shows the state of each year.
- The sign-in service takes the accounts in several secrets (`ACCOUNTS_PARTS`, `ACCOUNTS_1` …), so a team is no longer limited by the 5 KB of one Cloudflare secret. An encrypted build writes them to `worker-secrets.json`, next to the keys, ready for `wrangler secret bulk`. `ACCOUNTS` keeps working.
- A **Years** page in the administration chooses the published years: all, the last ones, from a year or one by one, whether the following ones open by themselves, and a preview of the administrator's own hidden years.
- `years` chooses which years are published (`open`, `automatic_from`, `closed`); without it every year is, and the build says so. `init` writes it so that a new instance publishes the following years only. On an encrypted instance administrators get a preview of their own hidden years.
- The administration of an encrypted instance shows the dashboard, the people, the previews and the current configuration: they travel encrypted so that only administrators open them. It is drawn once that file has been decrypted. Load the new `worker-accounts.json` into the sign-in service after upgrading.
- `admin_by_link` (off by default): on an encrypted instance, the personal link of a person listed in `admins` also opens the administration area, to set the instance up before sign-in exists.
- The data provider of a module receives `activity`: the totals of each person in each period, to compare a person with the team.
- The administration area asks for a credential and shows the steps for the deployment of the instance (GitHub Actions, GitLab CI, Docker Compose, Kubernetes, Helm or by hand), and the state of each one: present, missing, rejected or about to expire.
- Every credential of a source can be given as `NAME_FILE`; Compose, Kubernetes and Helm take any source credential without editing templates.
- `data/credentials.json` in the published site and the `--status-file` option of `build`; an encrypted instance publishes it encrypted for each administrator in `data/admin/`.
- Messages of the command line also remove the credentials of the analytics database, the GitHub App key and passwords written inside an address.
- Profile links in the administration area: every account opens the profile of the person on its platform.
- The dashboard shows the faces of the team by status, each one opening the panel of that person, and names the administrators.
- A redesigned panel of a person, with the key figures, the commits by month and the repositories.

- Export of the collected data to Neo4j, MongoDB, MySQL or PostgreSQL (#46).
- Forms for the accounts, sources and sign-in providers of every platform in the administration area (#49).
- Extension modules: data, screens and rules of your own. The impact screens became part of this mechanism and there is a single edition (#40).
- Every git-based platform as a source, with sign-in where it is safe (#39).
- A wide story player on large screens, details that fit each screen and sharing of every screen (#38).
- The administration area as a dashboard with pages, dialogs and assistants (#37).
- Installation as an app, with the static shell available offline (#34).
- A new sign-in screen, light, dark and system themes, and a language menu (#24, #33).
- A soundtrack for each screen of the story (#31).
- Journey through the years, statistics explorer and year comparison (#22, #30).
- A git-themed favicon and brand mark (#32, #36).
- Role-based home, administration area and detail sheets in the story (#20, #21).
- Sign-in service, sign-in providers, GitHub App credentials and self-hosted deployment with Docker Compose, Kubernetes and Helm (#7).
- Engine, collectors for GitHub, GitLab and local git, story player, reusable GitHub Action, Dockerfile, custom rules and demo (#1, #2, #3, #4, #5, #6).
- User and technical documentation in English and Spanish (#29).
- Optional network policies, private keys volume for encrypted self-hosted instances, contributing guide and issue forms (#51).
- Optional `id` of an account, and `POST /github/revoke` in the sign-in service.

### Changed

- **Breaking:** the Compose file needs Docker Compose 2.24 or later.
- **Breaking:** a `_FILE` variable takes precedence over the variable itself, also for the database connections of `export`.
- The states of a person are Active, Inactive and Few commits, each with its icon and its rule within reach.
- Fields that hold a list add each value with Enter and take pasted lists.
- **Breaking:** `visibility: all` without `encrypt: true` needs `publish_private_data_unencrypted: true` (#50).
- **Breaking:** Node.js 22.24 or later is required, as the MongoDB driver 8 does (#57).
- GitLab reviews come from approvals and comments, forks of GitLab are excluded by default and commit authors are assigned only on unambiguous evidence (#50).
- Every date is counted in the configured time zone, and pull requests and issues are selected by their last update (#50).
- **Breaking:** the impact option was replaced by extension modules (#40).
- **Breaking:** the self-hosted synchronisation does not publish an encrypted site without a fixed master key, and the Helm value `sync.keysOut` became `sync.keys` (#51).
- **Breaking:** the administration role belongs to the account written in `admins`, not to the person: the other accounts of that person open their own Wrapped without the role. Write in `admins` every account that must administer, build the site again and load the new `worker-accounts.json` into the sign-in service.
- **Breaking:** GitHub, GitLab, Gitea, Forgejo and Codeberg accounts receive a key only when their numeric identifier matches. Build the site again and load the new `worker-accounts.json` into the sign-in service, updating the service and the site together.
- **Breaking:** an encrypted build with `--keys-out` and `auth.key_proxy` stops when a provider keeps failing to give the identifier of an account without `id`.
- **Breaking:** encrypted files have a new format bound to the file name; build the site again.
- **Breaking:** an Azure DevOps account is recognised at sign-in only with `tenant` and `subject`, also on a site without encryption.
- **Breaking:** the git-wrapped Action stops an encrypted instance that has no `WRAPPED_MASTER_KEY`, instead of using a random key.
- The interface in Spanish addresses people as "tú" (#47).
- The cover banner no longer shows the number of screens (#35).
- `period.compare_previous` is now honoured and is `true` when the configuration does not set it; with `false` no screen compares with an earlier period. A period still running is compared with the same days of the year before.
- The command line accepts `--lang es` or `--lang en` for the messages about the configuration, and follows `LANG` without it.
- The output, the help and the logs of the command line, the synchronisation and the sign-in service are in English only; the messages about the configuration keep both languages, with English as the default.
- Without `languages` in the configuration the site lists English first (`[en, es]`), so the installable app is described in English.

### Fixed

- A site with an example person beside real people no longer says that its data is fictional.
- At 1440 pixels and wider the people list shows full names.
- A floating menu near the edge of a narrow screen stays whole.
- A built-in badge or archetype opens in its editor with its names, and saving it unchanged writes nothing.
- The emblems of an archetype have names, and the head of the «Sign-in providers» card stays on one line.
- Leaving a person out writes their account as the configuration has it, also for Azure DevOps addresses.
- **Update my data** works in the browser: it stopped before asking GitHub for anything.
- Merging two people keeps the numeric identifier, the Azure DevOps tenant and subject and the whole address of their accounts.
- The columns of the people list no longer move with a filter, a sort or a page.
- A dialog or panel opened with the pointer shows no focus ring.
- The switch between Administration and My Wrapped keeps its name on narrow screens, where only its icons show. The filters drawn with the same control show their text there again, and the “Rows per page” selector keeps its name.
- With reduced motion, the cards of the home page appear at once instead of one after another.
- An encrypted build without `auth.key_proxy` no longer waits up to an hour for a usage limit to look up identifiers.
- A dialog of the administration area takes the focus before it is shown, so a key pressed right after opening it no longer reaches the page behind.
- A long collection finishes: the installation token of a GitHub App is renewed before it expires, and the synchronisation of Kubernetes and Helm may last six hours (`sync.activeDeadlineSeconds`) (#55).
- The messages that check the configuration follow the language of the reader instead of being written in Spanish.
- While a period is running, the growth screen halves the days elapsed, not the whole period, and an unfinished month is no longer compared with a whole one in the story.
- A change shows its sign once, reads “no change” when there is none, and the statistics name the two years they compare.
- Nothing dated after the moment of the build is counted, so neither the demonstration nor a commit with a wrong date shows activity that has not happened or a year that has not started.
- A badge no longer leaves its arrow alone on a line, long repository names break at their separators and the figure cards of the dashboard never draw over their text.
- A failed read stops the build instead of publishing partial data; builds outside the browser wait for usage limits to be restored; limits are reported, repeated items count once and bot patterns no longer drop real people (#50).
- Change of year, module data for each period and access on an instance without providers (#48).
- Visual problems of the web application and of the administration area, which no longer rewrites what it cannot edit (#44, #47).
- Near badges and the check of token ownership (#23).
- Deployment files and documentation of encrypted self-hosted instances (#51).

### Security

- Accounts are matched by stable identifier and never by the part before `@`; the token and the key kept in the browser are reduced, the token is revoked on sign-out and a GitHub token that names no application is rejected.
- The installation token that git-wrapped creates asks only for read access to contents, pull requests, issues and metadata, never for every permission of the App (#55).
- The master key is not written to the keys file and an encrypted site names nobody (#45).
- Content Security Policy, cryptography checks, safe identifiers and paths, secret guards, hardened workflows and images, and a security baseline (#8, #19).

### Dependencies

- Updates of actions, images and packages (#10, #12, #13, #16, #25, #28, #41), and major upgrades of the toolchain kept out of Dependabot (#18).
- Preact 11.3.0 (#49).
- MongoDB driver 8.0.0, mysql2 3.27.0 and nginx 1.31, pinned by digest in Compose, Kubernetes and Helm (#57).
