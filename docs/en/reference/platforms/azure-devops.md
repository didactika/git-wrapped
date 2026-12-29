---
title: "Azure DevOps"
summary: "Read an Azure DevOps organization or an Azure DevOps Server collection: credentials, permissions, accounts and sign-in."
order: 90
---

## Source

```yaml
sources:
  - type: azure-devops
    organization: my-organization
    projects: [my-project]
    token_env: AZURE_DEVOPS_TOKEN
```

| Field | Required | Meaning |
|---|---|---|
| `host` | No | Server name without scheme or path, for example git.example.com. Default: `dev.azure.com`. |
| `organization` | Yes | Organization (or collection in Azure DevOps Server). |
| `projects` | No | Projects to read. With none, every project of the organization. |
| `token_env` | No | Name of the environment variable that holds the read-only token. Default: `AZURE_DEVOPS_TOKEN`. |
| `repos` | No | Which repositories to read: include, exclude (patterns with *), archived and forks. |

## Minimum permissions

- `Code: Read`
- `Project and Team: Read`
- `Build: Read (optional)`

## Credentials

Create a personal access token with the scopes of the table above and store it in `AZURE_DEVOPS_TOKEN`.

## What is read

The repositories of the projects in `projects` (all of them when the list is empty): commits, pull requests, reviews and pipelines. Azure DevOps reports changed files, not changed lines. With `visibility: public` only public projects are read.

## Accounts

The `login` is the sign-in name, for example `ana@example.com`. Only the part before `@` is published.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: azure-devops, login: ana@example.com }
```

## Sign-in

Sign-in works with Azure DevOps Services through Microsoft Entra ID, with PKCE and no secret.

1. Register an application in Microsoft Entra ID as a **Single-page application** with the address of the site, with a final slash, as redirect address.
2. Add the delegated permission `user_impersonation` of Azure DevOps.
3. Add the provider. `tenant` is the identifier of your directory; by default, `organizations`.

```yaml
auth:
  providers:
    - { type: azure-devops, client_id: your-application-id, tenant: your-tenant-id }
```

An encrypted instance also needs `AZURE_CLIENT_ID` (and, if wanted, `AZURE_TENANTS`) in the [sign-in service](page:reference/sign-in-service).
