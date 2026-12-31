# git-wrapped

[![CI](https://github.com/didactika/git-wrapped/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/didactika/git-wrapped/actions/workflows/ci.yml) [![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

A year in review, in the style of a Wrapped, for any team that uses git. Each person signs in and sees an animated story of their year and of the years before it, built as a static site from your repositories, with no database and no server of its own.

**[Live demo](https://didactika.github.io/git-wrapped-demo/)** · **[Documentation](https://docs.didactika.org/en/services/git-wrapped/)** · [Documentación en español](https://docs.didactika.org/es/services/git-wrapped/)

[![The cover of a person in the demo: a greeting, the year buttons, the banner that opens the Wrapped and the figures of the year](docs/_assets/en/cover.webp)](https://didactika.github.io/git-wrapped-demo/)

## Quick start

Everything runs in Docker. Build the image from a clone and generate a site with fictional data:

```sh
git clone https://github.com/didactika/git-wrapped.git
cd git-wrapped
docker build -t git-wrapped .
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped demo --out dist-demo
docker run --rm -p 8080:80 -v "$PWD/dist-demo:/usr/share/nginx/html:ro" nginx:alpine
```

Open <http://localhost:8080/> and choose **Explore as a person** or **Explore as admin**. In Git Bash on Windows, put `MSYS_NO_PATHCONV=1` before each `docker run`.

For your own team, describe the sources in `config/wrapped.yml`:

```yaml
title: My team
encrypt: true
sources:
  - type: github
    org: my-organization
```

A site opens on a sign-in screen, so it needs a way in. With `encrypt: true` each person enters with a personal link; [sign-in with GitHub or another platform](docs/en/reference/sign-in-configuration.md) needs the sign-in service. Without either of them nobody can enter the site.

Build it with a read-only token in `GITHUB_TOKEN` and a master secret in `WRAPPED_MASTER_KEY`, which you create once and keep:

```sh
export WRAPPED_MASTER_KEY="$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=')"
docker run --rm --user "$(id -u):$(id -g)" -e GITHUB_TOKEN -e WRAPPED_MASTER_KEY -v "$PWD:/work" git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

Publish `dist` and send each person privately the address of the site followed by their `link` in `.wrapped/keys.json`. Never publish that file (see [Encrypted instance](docs/en/guides/developers/encrypted-instance.md)).

To publish it every week with GitHub Actions and GitHub Pages, follow the [quick start of the documentation](docs/en/getting-started/quick-start.md). The package is not published on npm.

## Features

- A story for each person: commits, rhythm, languages, collaboration, archetype, badges and images to share, with details inside the story. Each year has its own look.
- A journey through all the years, a statistics explorer and year comparison.
- An administration area: dashboard, people, data selection, published years, badge and archetype editor, sign-in providers and synchronisation, applied as a configuration file or a pull request.
- Your own archetypes and badges as YAML rules, and modules that add data, screens and rules.
- An archive that keeps closed years after their repositories are gone, and export to Neo4j, MongoDB, MySQL or PostgreSQL.
- Spanish and English, with more languages one file away. Installable as an app, light and dark themes.

## Supported platforms

GitHub, GitLab, Bitbucket Cloud, Bitbucket Server / Data Center, Gitea, Forgejo, Codeberg, Gogs, Azure DevOps, SourceHut, Gerrit, and any git repository, local or by URL. Each platform provides different figures; see [Platforms](docs/en/reference/platforms/index.md). Sign-in is offered with GitHub, GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud and Azure DevOps.

## Self-hosting

The site is a folder of static files that any web server publishes. The [self-hosted deployment guide](docs/en/guides/developers/self-hosted-deployment.md) covers Docker Compose, Kubernetes and the Helm chart in [`deploy`](deploy), including the sign-in service and the scheduled synchronisation. Images are built from a clone of this repository.

## Security

Personal data can be encrypted with one key for each person, the key never reaches the server of the site, and the build stops if a secret appears in its output. A strict Content Security Policy is generated with every build. See [Security](docs/en/concepts/security.md), and report vulnerabilities privately as the [security policy](SECURITY.md) describes.

## Documentation

The documentation is published at <https://docs.didactika.org/en/services/git-wrapped/> ([en español](https://docs.didactika.org/es/services/git-wrapped/)) and lives in [`docs`](docs):

|                         | English                                            | Español                                            |
| ----------------------- | -------------------------------------------------- | -------------------------------------------------- |
| Home                    | [docs/en/index.mdx](docs/en/index.mdx)             | [docs/es/index.mdx](docs/es/index.mdx)             |
| Getting started         | [docs/en/getting-started](docs/en/getting-started) | [docs/es/getting-started](docs/es/getting-started) |
| Concepts                | [docs/en/concepts](docs/en/concepts)               | [docs/es/concepts](docs/es/concepts)               |
| Guides                  | [docs/en/guides](docs/en/guides)                   | [docs/es/guides](docs/es/guides)                   |
| Reference               | [docs/en/reference](docs/en/reference)             | [docs/es/reference](docs/es/reference)             |
| Technical documentation | [docs/en/technical](docs/en/technical/README.md)   | [docs/es/technical](docs/es/technical/README.md)   |

## Contributing

Issues and pull requests are welcome: read [CONTRIBUTING](CONTRIBUTING.md). Notable changes are in the [changelog](CHANGELOG.md).

## Development

Development runs entirely in Docker, nothing to install locally:

```sh
docker run --rm -v "$PWD:/w" -w /w node:22-bookworm sh scripts/ci/ci.sh
```

Smoke test of a served site (needs Edge or Chrome; CI does not run it):

```sh
node scripts/dev/serve.ts dist-demo 8080 &
npm run smoke -- http://localhost:8080 "#/" "#/demo/person" "#/demo/admin"
```

End-to-end test of the site as an app (manifest, service worker, offline shell, no personal data in Cache Storage, update and install flows). It needs a browser, so CI does not run it; it runs in the Playwright image on a site already built with `scripts/ci/ci.sh`:

```sh
# once: docker run --rm -v wrapped-pw:/pw -w /pw mcr.microsoft.com/playwright:v1.49.0-noble npm install playwright@1.49.0
docker run --rm -v "$PWD:/w" -v wrapped-pw:/pw -w /w mcr.microsoft.com/playwright:v1.49.0-noble node --experimental-strip-types scripts/e2e/pwa/pwa.ts dist-demo
```

The browser tests of every pull request are listed in `scripts/e2e/suites.ts`. Among them, `devices-*` walks the demonstration in WebKit (iPhone and iPad) and Firefox, `a11y-*` checks WCAG 2.1 A and AA and the keyboard, and `preview` reads what a shared link shows. To read the preview of a published site: `node scripts/e2e/preview/preview.ts https://your.site/`.

## Licence

[Apache-2.0](LICENSE).
