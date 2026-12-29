---
title: "GitHub"
summary: "Read GitHub organizations and users, including GitHub Enterprise Server: credentials, permissions, accounts and sign-in."
order: 10
---

## Source

```yaml
sources:
  - type: github
    org: my-organization
    token_env: GITHUB_TOKEN
```

| Field | Required | Meaning |
|---|---|---|
| `org` | Yes | Organization (or user). |
| `host` | No | Server name without scheme or path, for example git.example.com. |
| `token_env` | No | Name of the environment variable that holds the read-only token. Default: `GITHUB_TOKEN`. |
| `repos` | No | Which repositories to read: include, exclude (patterns with *), archived and forks. |

## Minimum permissions

- `Contents: Read`
- `Pull requests: Read`
- `Issues: Read`
- `Metadata: Read`

## Credentials

Use a GitHub App or a fine-grained token with the permissions of the table above. The steps are in [Credentials](page:guides/developers/credentials). For GitHub Enterprise Server set `host` to the name of the server and give a token in `token_env`: the GitHub App variables apply to github.com only.

## What is read

The repositories of the organization or user in `org`: commits of the default branch, pull requests with all their reviews, and issues. The lines of each language are estimated. Every permission of the table above is read-only. GitHub pipelines are not read.

## Accounts

Accounts are recognised by user name. An account of GitHub Enterprise Server also carries its `host`.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: github, login: ana-dev }
```

## Sign-in

Sign-in works with github.com through the [sign-in service](page:reference/sign-in-service). See [Sign-in configuration](page:reference/sign-in-configuration).
