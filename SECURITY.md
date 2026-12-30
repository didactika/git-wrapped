# Security policy

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: **Security → Report a vulnerability** in this repository. Do not open a public issue.

You will receive an acknowledgement within five working days. Fixes are published on the `main` branch, released as a new 1.x version and recorded in the [changelog](CHANGELOG.md).

## Scope

- The engine (`packages/*`), the sign-in service (`auth/worker`), the GitHub Action (`action.yml`), the container images and the deployment files (`deploy/`).
- The generated site: it must never contain tokens, e-mail addresses or data of people who are not part of the configured instance.

## Design principles

- Tokens are read from environment variables and are never written to the generated data.
- The generated site is static, serves its own fonts and loads nothing from third-party servers at run time. A strict Content Security Policy is generated with every build (see [Security](docs/en/concepts/security.md)).
- In private instances every personal file is encrypted (AES-GCM, key derived with HKDF) and the key travels only in the URL fragment, which the server never receives.
- The build refuses unsafe person identifiers and file paths, and stops if a secret appears in the generated site.
- The production dependencies are audited on every pull request and every change of `main`, and updated weekly by Dependabot.
