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

The projects of every group in `groups`, subgroups included: commits of the default branch, merge requests, reviews, issues and pipelines. Figures by language are not available.

A review is an approval, a request for changes or a comment of someone other than the author on a merge request. The comments of one person on one merge request on the same day count as one review; bots are not counted. Reading them takes one request for each merge request. When the notes of a merge request cannot be read, the assigned reviewers are counted instead, with the date the merge request was created, and the build log says so.

## Accounts

Commits carry a name and an e-mail address but no user. Each commit is assigned by the first of these that applies:

1. An e-mail address listed in the `aliases` of a person.
2. A private commit address of the instance (`users.noreply.` followed by the server).
3. The e-mail address of a member, when GitLab provides it.
4. A name listed in the `aliases` of a person, or the name of the person.
5. A name or user name that belongs to exactly one member.

The part of an e-mail address before `@` is never used on its own. A name shared by several accounts is not assigned, and the build log asks for the e-mail address to be added to `aliases`.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: gitlab, host: gitlab.example.com, login: ana.perez }
```

## Sign-in

Sign-in uses PKCE and no service. See [Sign-in configuration](page:reference/sign-in-configuration).
