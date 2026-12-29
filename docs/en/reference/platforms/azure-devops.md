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
| `insecure` | No | Allows http on a local server (localhost, 127.0.0.1) for tests. Never on a network. Default: `false`. |
| `repos` | No | Which repositories to read: include, exclude (patterns with *), archived and forks. |

## Minimum permissions

- `Code: Read`
- `Project and Team: Read`
- `Build: Read (optional)`

## Credentials

Create a personal access token with the scopes of the table above and store it in `AZURE_DEVOPS_TOKEN`.

## What is read

The repositories of the projects in `projects` (all of them when the list is empty): commits, pull requests, reviews and pipelines. Azure DevOps reports changed files, not changed lines. With `visibility: public` only public projects are read. A review is dated when the pull request was closed, or when it was opened while it is still active.

## Accounts

The `login` is the sign-in name, for example `ana@example.com`. Only the part before `@` is published.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: azure-devops, login: ana@example.com }
```

The `login` assigns the activity to the person. It does not identify them when they sign in, because it can change. To be recognised when they sign in, on any instance, the account also needs `tenant`, the identifier of the Microsoft Entra ID directory, and `subject`, the object identifier of the person in that directory. Both are GUIDs, shown in the Microsoft Entra admin centre (**Overview** of the directory, and the profile of the user). Neither is published; a site without encryption publishes only a SHA-256 digest of the two.

```yaml
      - platform: azure-devops
        login: ana@example.com
        tenant: 00000000-0000-0000-0000-000000000000
        subject: 11111111-1111-1111-1111-111111111111
```

Without these two values the person is not recognised at sign-in: an encrypted instance has no entry for the account in `worker-accounts.json`, and the build log says so.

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

An encrypted instance also needs `AZURE_CLIENT_ID` and `AZURE_TENANTS`, the identifiers of the allowed directories, in the [sign-in service](page:reference/sign-in-service). Without `AZURE_TENANTS` no key is delivered. The administration role of an Azure DevOps sign-in on an encrypted instance comes from the sign-in service.
