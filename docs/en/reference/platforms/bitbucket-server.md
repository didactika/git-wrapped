---
title: "Bitbucket Server / Data Center"
summary: "Read projects of Bitbucket Server or Data Center: credentials, permissions and accounts."
order: 40
---

## Source

```yaml
sources:
  - type: bitbucket-server
    host: bitbucket.example.com
    projects: [PRJ]
    token_env: BITBUCKET_SERVER_TOKEN
```

| Field | Required | Meaning |
|---|---|---|
| `host` | Yes | Server name without scheme or path, for example git.example.com. |
| `context_path` | No | Path of the application when it is not at the root, for example /bitbucket. |
| `projects` | Yes | Project keys (PRJ) or personal projects (~user). |
| `token_env` | No | Name of the environment variable that holds the read-only token. Default: `BITBUCKET_SERVER_TOKEN`. |
| `insecure` | No | Allows http on a local server (localhost, 127.0.0.1) for tests. Never on a network. Default: `false`. |
| `repos` | No | Which repositories to read: include, exclude (patterns with *), archived and forks. |

## Minimum permissions

- `Project: Read`
- `Repository: Read`

## Credentials

Create an HTTP access token (personal, project or repository) with read permission and store it in `BITBUCKET_SERVER_TOKEN`.

## What is read

The repositories of every project in `projects`: commits, pull requests and reviews. Lines, languages, issues and pipelines are not read. With `visibility: public` only public repositories are read. A review is dated with the last update of the pull request.

## Accounts

The `login` is the user slug. Accounts need `host`.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: bitbucket-server, host: bitbucket.example.com, login: ana }
```

## Sign-in

Bitbucket Server / Data Center is not offered as a sign-in. On an encrypted instance people enter with their personal link.
