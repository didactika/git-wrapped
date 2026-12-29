---
title: "Forgejo"
summary: "Read organizations and users of Forgejo: credentials, permissions, accounts and sign-in."
order: 60
---

## Source

```yaml
sources:
  - type: forgejo
    host: git.example.com
    owners: [my-organization]
    token_env: FORGEJO_TOKEN
```

| Field | Required | Meaning |
|---|---|---|
| `host` | Yes | Server name without scheme or path, for example git.example.com. |
| `owners` | Yes | Organizations or users. |
| `token_env` | No | Name of the environment variable that holds the read-only token. Default: `FORGEJO_TOKEN`. |
| `insecure` | No | Allows http on a local server (localhost, 127.0.0.1) for tests. Never on a network. Default: `false`. |
| `repos` | No | Which repositories to read: include, exclude (patterns with *), archived and forks. |

## Minimum permissions

- `read:repository`
- `read:organization`
- `read:user`
- `read:issue`

## Credentials

1. In Forgejo, open **Settings**, **Applications**, **Generate new token**, with a user that can read the repositories.
2. Give the four read scopes of the table above.
3. Store the token in the variable named by `token_env` (by default `FORGEJO_TOKEN`).

## What is read

The repositories of every name in `owners`: commits with their lines, pull requests with their reviews and issues. The lines of each language are estimated from the files of each commit. Empty repositories are skipped; archived repositories, forks and private repositories are read only when the configuration asks for them (`repos.archived`, `repos.forks`, `visibility: all`).

## Accounts

Accounts are recognised by user name and server. Gitea, Forgejo and Codeberg share one kind of account.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: forgejo, host: forge.example.org, login: ana }
```

## Sign-in

1. Create an OAuth2 application (**Settings**, **Applications**) with the address of the site, with a final slash, as redirect address. Clear **Confidential client**: the sign-in uses PKCE and no secret.
2. Add the provider:

```yaml
auth:
  providers:
    - { type: forgejo, host: forge.example.org, client_id: your-client-id }
```

Without `proxy`, the browser exchanges the code with the server itself, which must then allow the address of the site in its CORS settings. With `proxy`, the [sign-in service](page:reference/sign-in-service) makes the exchange; list the server in `GITEA_HOSTS`. An encrypted instance always uses the service and needs the server written with its client ID (`GITEA_HOSTS=forge.example.org=your-client-id`), so that keys are delivered only for sign-ins of that application.
