# Contributing

Issues and pull requests are welcome, in English or in Spanish. Report vulnerabilities as described in the [security policy](SECURITY.md), never in a public issue.

## Build and test

Everything runs in Docker; nothing has to be installed. From the root of the repository:

```sh
docker run --rm -v "$PWD:/w" -v git-wrapped-nm:/w/node_modules -w /w node:22-bookworm sh scripts/ci/ci.sh
```

`scripts/ci/ci.sh` installs the dependencies, checks the types, runs the tests and the tests of the synchronisation script, builds and checks the security policy of the generated site. In Git Bash on Windows, put `MSYS_NO_PATHCONV=1` before `docker run`.

A change to the images or to the deployment files is also checked as CI does it (see [.github/workflows/ci.yml](.github/workflows/ci.yml)):

```sh
docker build -t git-wrapped-auth auth/worker
docker build --target sync -t git-wrapped-sync .
docker build -t git-wrapped .
sh scripts/ci/check-images.sh git-wrapped-sync git-wrapped
```

The browser tests run on every pull request (`.github/workflows/browser.yml`; `scripts/e2e/suites.mjs` lists what each job runs). To run one by hand in the Playwright image, the [README](README.md#development) shows how.

## Code

- Keep the style and the names of the surrounding code. Code, comments and logs are written in English; Spanish appears only in `docs/es` and in translation files.
- Add or update the tests of what you change. Do not weaken a test or a security measure to make a check pass.
- Never commit secrets, keys files or real personal data; use fictional data in tests and examples.
- A change that people notice updates the documentation in `docs/en` and `docs/es`, with the same content in both.

## Branches and pull requests

1. Create a branch from an updated `main`, named after the change (`fix/...`, `feat/...`, `docs/...`).
2. Write commit messages as [Conventional Commits](https://www.conventionalcommits.org/): `fix: ...`, `feat: ...`, `docs: ...`. Mark an incompatible change with `!`.
3. Add a line to [CHANGELOG.md](CHANGELOG.md).
4. Open a pull request against `main` and fill in the template. It is merged after review, once CI passes.

## Releases

A release is made of the commit of `main` that carries its version: the same one in every `package.json` and in the Helm chart, and a section `## X.Y.Z` in the [changelog](CHANGELOG.md). Once CI is green for that commit, run the **Release** workflow from `main` with the version, or push the tag `vX.Y.Z`. The workflow checks all of it and publishes the GitHub release.

## Licence

Contributions are accepted under the [Apache License 2.0](LICENSE) of the project.
