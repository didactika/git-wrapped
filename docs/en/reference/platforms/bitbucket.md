---
title: "Bitbucket Cloud"
summary: "Read a Bitbucket Cloud workspace: credentials, permissions, accounts and sign-in."
order: 30
---

## Source

```yaml
sources:
  - type: bitbucket
    workspace: my-workspace
    token_env: BITBUCKET_TOKEN
```

| Field | Required | Meaning |
|---|---|---|
| `workspace` | Yes | Workspace identifier. |
| `token_env` | No | Name of the environment variable that holds the read-only token. Default: `BITBUCKET_TOKEN`. |
| `user_env` | No | Name of the environment variable that holds the user name, when the credential is a user and a password. Default: `BITBUCKET_USER`. |
| `line_stats` | No | Reads the lines of every commit (one extra request per commit). Without it, lines stay at zero. Default: `true`. |
| `repos` | No | Which repositories to read: include, exclude (patterns with *), archived and forks. |

## Minimum permissions

- `Repositories: Read`
- `Pull requests: Read`
- `Issues: Read`
- `Pipelines: Read (optional)`

## Credentials

Use one of these:

- a workspace or repository access token with the permissions of the table above, in `BITBUCKET_TOKEN`; or
- an Atlassian API token in `BITBUCKET_TOKEN` and the e-mail address of the account in the variable named by `user_env`.

## What is read

The repositories of `workspace`: commits of the main branch, pull requests, reviews, issues and pipelines. With `line_stats: true` one request per commit reads its exact lines; with `false` lines stay at zero. Commits whose author has no Bitbucket account are not assigned to anyone.

## Accounts

The `login` is the nickname of the account.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: bitbucket, login: ana }
```

## Sign-in

1. In the workspace settings, add an OAuth consumer with the address of the site, with a final slash, as callback address and the **Account: Read** permission.
2. Give the service `BITBUCKET_CLIENT_ID` and the secret `BITBUCKET_CLIENT_SECRET`.
3. Add the provider:

```yaml
auth:
  providers:
    - { type: bitbucket, client_id: your-consumer-key, proxy: https://wrapped.example.org }
```

Bitbucket Cloud has no PKCE: the sign-in service keeps the secret and makes the exchange.
