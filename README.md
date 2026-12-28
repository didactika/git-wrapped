# git-wrapped

A year-in-review, "Wrapped" style, for any team that uses git. Works with GitHub, GitLab and any git remote. Static site, no database, no server.

- Animated 9:16 story per person: commits, rhythm, languages, collaboration, archetype, badges, shareable images.
- Admin sandbox, people dashboard, demo user, Spanish and English (more languages are one file away).
- Your own archetypes and badges as YAML rules.
- Public build, personal data computed in the browser with a read-only token, or encrypted personal links.

```sh
git-wrapped demo --out dist        # fictional data
git-wrapped build --config config/wrapped.yml --out dist
```

Documentation: [English](docs/en/index.md) · [Español](docs/es/index.md). Licensed under Apache-2.0.

Development runs entirely in Docker, nothing to install locally:

```sh
docker run --rm -v "$PWD:/w" -w /w node:22-bookworm sh scripts/ci.sh
```
Smoke test of a served site (needs Edge or Chrome; CI does not run it):

```sh
node scripts/serve.mjs dist-demo 8080 &
npm run smoke -- http://localhost:8080 "#/" "#/demo/person" "#/demo/admin"
```
