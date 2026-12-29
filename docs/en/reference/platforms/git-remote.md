---
title: "Git (remote URL)"
summary: "Read any repository by its https or ssh address: credentials, safety and accounts."
order: 130
---

## Source

```yaml
sources:
  - type: git-remote
    url: https://git.example.com/team/app.git
    token_env: REPO_TOKEN
```

| Field | Required | Meaning |
|---|---|---|
| `url` | Yes | https://, ssh:// or git@host:path address of the repository, without credentials. |
| `name` | No | Name shown for the repository. |
| `branch` | No | Branch to read. By default, the one the server marks as default. |
| `depth` | No | Reads only the last N commits. |
| `token_env` | No | Name of the environment variable that holds the token (https). Without it the repository is read anonymously. |
| `token_user` | No | User name sent with the token, for servers that ask for a specific one (for example oauth2). Default: `x-access-token`. |
| `ssh_key_env` | No | Environment variable with the private deploy key (ssh). |
| `known_hosts_env` | No | Environment variable with the known_hosts line of the server (required with ssh). |

## Minimum permissions

- Read access to the repository (token, or deploy key with read access)

## Credentials

- **https**: name in `token_env` the variable that holds a read-only token; `token_user` changes the user name sent with it.
- **ssh**: name in `ssh_key_env` the variable with a read-only deploy key and in `known_hosts_env` the one with the `known_hosts` line of the server. The server is always verified.

## What is read

The repository is cloned into a temporary folder, its history is read and the folder is deleted. Commits have exact lines and languages.

## Accounts

Authors are identified by their e-mail address, which is never published.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: git, login: ana@example.com }
```

## Safety

- The clone runs no hooks, uses no templates or submodules and follows no redirects.
- The git configuration of the machine and of the user is ignored.
- Only https and ssh are allowed; http and git work with `insecure: true` on `localhost` only.
- The address cannot carry a user name or a password, and addresses or branch names that start like an option are refused.
- The token travels in an HTTP header set through the environment: it is not on the command line, in the logs or in error messages.

## Sign-in

Git (remote URL) is not offered as a sign-in. On an encrypted instance people enter with their personal link.
