# Security policy

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: **Security → Report a vulnerability** in this repository. Do not open a public issue.

You will receive an acknowledgement within five working days. Fixes are published on the `main` branch and announced in the release notes.

## Scope

- The engine (`packages/*`), the GitHub Action (`action.yml`) and the container image.
- The generated site: it must never contain tokens, e-mail addresses or data of people who are not part of the configured instance.

## Design principles

- Tokens are read from environment variables and are never written to the generated data.
- The generated site is static, serves its own fonts and loads nothing from third-party servers at run time. A strict Content Security Policy is generated with every build (see `docs/en/security.md`).
- In private instances every personal file is encrypted (AES-GCM, key derived with HKDF) and the key travels only in the URL fragment, which the server never receives.
- The build refuses unsafe person identifiers and file paths, and stops if a secret appears in the generated site.
- Dependencies are audited on every change and updated weekly by Dependabot.

---

# Política de seguridad

Comunique las vulnerabilidades de forma privada desde **Security → Report a vulnerability** en este repositorio; no abra una incidencia pública. Se acusa recibo en un máximo de cinco días laborables.
