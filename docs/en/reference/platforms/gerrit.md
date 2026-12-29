---
title: "Gerrit"
summary: "Read a Gerrit server: credentials, permissions and accounts."
order: 110
---

## Source

```yaml
sources:
  - type: gerrit
    host: gerrit.example.com
    user_env: GERRIT_USER
    token_env: GERRIT_TOKEN
```

| Field | Required | Meaning |
|---|---|---|
| `host` | Yes | Server name without scheme or path, for example git.example.com. |
| `context_path` | No | Path of Gerrit when it is not at the root, for example /r. |
| `user_env` | No | Name of the environment variable that holds the user name, when the credential is a user and a password. Default: `GERRIT_USER`. |
| `token_env` | No | Name of the environment variable that holds the read-only token. Default: `GERRIT_TOKEN`. |
| `insecure` | No | Allows http on a local server (localhost, 127.0.0.1) for tests. Never on a network. Default: `false`. |
| `repos` | No | Which repositories to read: include, exclude (patterns with *), archived and forks. |

## Minimum permissions

- Read on refs/* of the projects
- HTTP password of a user who can see the changes

## Credentials

In **Settings**, **HTTP Credentials**, generate a password. Store the user name in `GERRIT_USER` and the password in `GERRIT_TOKEN`.

## What is read

Every project that the user can see: changes count as pull requests, Code-Review votes as reviews, and the current revision of each merged change as a commit, with exact lines. With `visibility: public` only the projects that can be read without signing in are read.

## Accounts

The `login` is the user name of the account; for an account without a user name, its account number. Accounts need `host`.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: gerrit, host: gerrit.example.com, login: ana }
```

## Sign-in

Gerrit is not offered as a sign-in. On an encrypted instance people enter with their personal link.
