# git-wrapped

[![CI](https://github.com/didactika/git-wrapped/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/didactika/git-wrapped/actions/workflows/ci.yml) [![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

A year-in-review, "Wrapped" style, for any team that uses git. Works with GitHub, GitLab and any git remote. Static site, no database, no server of its own.

- A sign-in screen, then a role-based home: each person sees an animated 9:16 story of their year (commits, rhythm, languages, collaboration, archetype, badges, shareable images) with details inside the story, a journey through all their years and a statistics explorer.
- An administration area: overview of everyone who contributed, data selection, a badge and archetype studio, sign-in providers and a sync button, with the configuration they produce ready to copy or to send as a pull request.
- A demo with fictional data and two roles, Spanish and English (more languages are one file away). Modules add data, screens and rules of your own.
- Your own archetypes and badges as YAML rules.
- Public build, personal data computed in the browser with a read-only token, or encrypted personal links with a sign-in service that delivers the keys.
- Installable as an app on phones and computers, with the static shell available offline and nothing personal ever stored by the service worker.
- Self-hosting with Docker Compose, Kubernetes and Helm.

The package is not published on npm. Build the Docker image and run it in the folder that holds your configuration:

```sh
docker build -t git-wrapped https://github.com/didactika/git-wrapped.git
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped demo --out dist   # fictional data
docker run --rm --user "$(id -u):$(id -g)" -e GITHUB_TOKEN -v "$PWD:/work" git-wrapped build --config config/wrapped.yml --out dist
```

## Documentation

The documentation is published at <https://docs.didactika.org/> and lives in [`docs`](docs):

| | English | Español |
|---|---|---|
| Home, with a route for people, administrators and the people who deploy it | [docs/en/index.mdx](docs/en/index.mdx) | [docs/es/index.mdx](docs/es/index.mdx) |
| Getting started | [docs/en/getting-started](docs/en/getting-started) | [docs/es/getting-started](docs/es/getting-started) |
| Concepts | [docs/en/concepts](docs/en/concepts) | [docs/es/concepts](docs/es/concepts) |
| Guides | [docs/en/guides](docs/en/guides) | [docs/es/guides](docs/es/guides) |
| Reference | [docs/en/reference](docs/en/reference) | [docs/es/reference](docs/es/reference) |
| Technical documentation (domain, requirements, use cases, analysis, design, code map, quality) | [docs/en/technical](docs/en/technical/README.md) | [docs/es/technical](docs/es/technical/README.md) |

A live demo is at <https://didactika.github.io/git-wrapped-demo/>. Licensed under [Apache-2.0](LICENSE). See [Contributing](CONTRIBUTING.md), the [changelog](CHANGELOG.md) and the [security policy](SECURITY.md).

## Development

Development runs entirely in Docker, nothing to install locally:

```sh
docker run --rm -v "$PWD:/w" -w /w node:22-bookworm sh scripts/ci.sh
```

Smoke test of a served site (needs Edge or Chrome; CI does not run it):

```sh
node scripts/serve.mjs dist-demo 8080 &
npm run smoke -- http://localhost:8080 "#/" "#/demo/person" "#/demo/admin"
```

End-to-end test of the site as an app (manifest, service worker, offline shell, no personal data in Cache Storage, update and install flows). It needs a browser, so CI does not run it; it runs in the Playwright image on a site already built with `scripts/ci.sh`:

```sh
# once: docker run --rm -v wrapped-pw:/pw -w /pw mcr.microsoft.com/playwright:v1.49.0-noble npm install playwright@1.49.0
docker run --rm -v "$PWD:/w" -v wrapped-pw:/pw -w /w mcr.microsoft.com/playwright:v1.49.0-noble node scripts/pwa-e2e.mjs dist-demo
```
