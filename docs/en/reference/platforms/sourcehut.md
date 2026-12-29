---
title: "SourceHut"
summary: "Read the repositories of SourceHut users: credentials, permissions and accounts."
order: 100
---

## Source

```yaml
sources:
  - type: sourcehut
    users: ["~my-user"]
    token_env: SOURCEHUT_TOKEN
```

| Field | Required | Meaning |
|---|---|---|
| `users` | Yes | Users, with the ~ prefix. |
| `host` | No | Server name without scheme or path, for example git.example.com. Default: `sr.ht`. |
| `token_env` | No | Name of the environment variable that holds the read-only token. Default: `SOURCEHUT_TOKEN`. |
| `repos` | No | Which repositories to read: include, exclude (patterns with *), archived and forks. |

## Minimum permissions

- `git.sr.ht: PROFILE (read)`
- `git.sr.ht: REPOSITORIES (read)`
- `git.sr.ht: OBJECTS (read)`

## Credentials

Create a personal access token for git.sr.ht with the read grants of the table above and store it in `SOURCEHUT_TOKEN`.

## What is read

The repositories of every user in `users`: commits with exact lines and languages. SourceHut has no pull requests; patches sent by mailing list are not read. With `visibility: public` only public repositories are read.

## Accounts

Commits carry a name and an e-mail address. Add them to the `aliases` of the person; a commit that matches no alias is counted as a `git` account of its address.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: sourcehut, login: "~ana" }
    aliases: [ana@example.com]
```

## Sign-in

SourceHut is not offered as a sign-in. On an encrypted instance people enter with their personal link.
