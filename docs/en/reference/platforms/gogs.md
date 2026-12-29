---
title: "Gogs"
summary: "Read organizations and users of Gogs: credentials, permissions and accounts."
order: 80
---

## Source

```yaml
sources:
  - type: gogs
    host: gogs.example.com
    owners: [my-team]
    token_env: GOGS_TOKEN
```

| Field | Required | Meaning |
|---|---|---|
| `host` | Yes | Server name without scheme or path, for example git.example.com. |
| `owners` | Yes | Organizations or users. |
| `token_env` | No | Name of the environment variable that holds the read-only token. Default: `GOGS_TOKEN`. |
| `depth` | No | Limits each clone to the last N commits. |
| `insecure` | No | Allows http on a local server (localhost, 127.0.0.1) for tests. Never on a network. Default: `false`. |
| `repos` | No | Which repositories to read: include, exclude (patterns with *), archived and forks. |

## Minimum permissions

- Access token of a user who can read the repositories

## Credentials

Create an access token in **Your Settings**, **Applications**, and store it in `GOGS_TOKEN`.

## What is read

The API of Gogs lists the repositories of `owners` and each one is cloned to read its commits, with exact lines and languages, and then deleted. `depth` limits each clone. The machine that builds the site needs git. Pull requests, reviews and issues are not read.

## Accounts

Commits are identified by the e-mail address of their author, so the account of a person is a `git` account. The address is not published.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: git, login: ana@example.com }
```

## Sign-in

Gogs is not offered as a sign-in. On an encrypted instance people enter with their personal link.
