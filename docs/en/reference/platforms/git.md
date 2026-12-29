---
title: "Git (local)"
summary: "Read a repository already on the disk of the build machine."
order: 120
---

## Source

```yaml
sources:
  - type: git
    path: ./my-repository
```

| Field | Required | Meaning |
|---|---|---|
| `path` | Yes | Folder of the repository. |
| `name` | No | Name shown for the repository. |

## Minimum permissions

- Read access to the folder

## Credentials

No credential is needed: read access to the folder is enough.

## What is read

The history of the repository in `path`: commits with exact lines and languages.

## Accounts

Authors are identified by their e-mail address, which is never published: the site shows the part before `@`.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: git, login: ana@example.com }
```

## Sign-in

Git (local) is not offered as a sign-in. On an encrypted instance people enter with their personal link.
