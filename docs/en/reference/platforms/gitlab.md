---
title: "GitLab"
summary: "Read GitLab groups on gitlab.com or a self-managed server: credentials, permissions, accounts and sign-in."
order: 20
---

## Source

```yaml
sources:
  - type: gitlab
    host: gitlab.example.com
    groups: [my-group]
    token_env: GITLAB_TOKEN
```

| Field | Required | Meaning |
|---|---|---|
| `groups` | Yes | Groups, with subgroups included. |
| `host` | No | Server name without scheme or path, for example git.example.com. Default: `gitlab.com`. |
| `token_env` | No | Name of the environment variable that holds the read-only token. Default: `GITLAB_TOKEN`. |
| `repos` | No | Which repositories to read: include, exclude (patterns with *), archived and forks. |

## Minimum permissions

- `read_api`
- `read_repository`

## Credentials

Create a group access token with the scopes of the table above, the Reporter role and an expiry date. The steps are in [Credentials](page:guides/developers/credentials).

## What is read

The projects of every group in `groups`, subgroups included: commits, merge requests, reviews, issues and pipelines. Figures by language are not available.

## Accounts

Commits carry a name and an e-mail address but no user. They are matched with the project members and with the `aliases` of each person.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: gitlab, host: gitlab.example.com, login: ana.perez }
```

## Sign-in

Sign-in uses PKCE and no service. See [Sign-in configuration](page:reference/sign-in-configuration).
