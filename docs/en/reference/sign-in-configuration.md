---
title: "Sign-in configuration"
summary: "The auth and admins keys, the providers, the setups for public and encrypted instances, and the permissions each sign-in asks for."
order: 20
---

Visitors sign in with GitHub, GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud or Azure DevOps. Signing in identifies the person, opens their own Wrapped and, for the logins listed in `admins`, unlocks the administration area. A site built without an `auth` section has no providers: its sign-in screen tells administrators to add one, and personal links still work.

## What signing in does

- It tells the site who the visitor is, by their account on the platform and server used. The site matches that account, by its numeric identifier where the platform has one, with the accounts of each person (see [People and accounts](page:reference/configuration#people-and-accounts)).
- On a public instance, it opens the visitor's own Wrapped and lets them add the data that the public build does not contain (see [Update your data](page:guides/update-your-data)).
- On an encrypted instance, it delivers the visitor's personal key, so they do not need a personal link.
- It gives the administration role to the logins listed in `admins`.

Only the providers listed in `auth.providers` that are visible are offered, in the configured order, and only those are published in `data/config.json`.

## Permissions

- **GitHub**: sign-in uses a GitHub App (see [Credentials](page:guides/developers/credentials)). Its token has no scopes: it can read what the App is installed on and the person can see, with the read-only permissions of the App. With an OAuth application the sign-in asks for `read:user`, and `repo` only when the person asks to include private repositories or an administrator opens a pull request or starts the synchronisation.
- **GitLab**: only the `read_user` scope.
- **Gitea, Forgejo and Codeberg**: only the `read:user` scope.
- **Bitbucket Cloud**: the **Account: Read** permission of the OAuth consumer.
- **Azure DevOps**: the delegated permission `user_impersonation`, with the basic profile of the account.

The set-up of each application is in the page of its [platform](page:reference/platforms).

A GitHub access token is kept in the session storage of the tab; the token of any other provider is dropped as soon as the identity is confirmed. A token is not sent to any server other than the provider of the sign-in and the sign-in service described below, and signing out revokes it where the provider allows it.

## Providers

```yaml
auth:
  providers:
    - { type: github, label: GitHub, client_id: Iv23xxxx, proxy: https://wrapped.example.org }
    - { type: gitlab, label: Company GitLab, host: gitlab.example.com, client_id: abc, order: 2 }
    - { type: gitlab, host: gitlab.com, client_id: def, visible: false }
  key_proxy: https://wrapped.example.org
admins: [github-login, gitlab.example.com/other-login]
```

| Field | Meaning |
|---|---|
| `auth.providers[].type` | `github`, `gitlab`, `gitea`, `forgejo`, `codeberg`, `bitbucket` or `azure-devops`. |
| `auth.providers[].label` | Text of the button. Default: the name of the platform, or the address of the server. |
| `auth.providers[].host` | Server of GitLab, Gitea, Forgejo or Codeberg, including self-hosted ones. Default: `gitlab.com` or `codeberg.org`; required for Gitea and Forgejo. The other types do not accept it. |
| `auth.providers[].client_id` | Public identifier of the application on that provider. Required. |
| `auth.providers[].proxy` | Address of the [sign-in service](page:reference/sign-in-service) that exchanges the code for a token. Required for GitHub and Bitbucket Cloud; optional for Gitea, Forgejo and Codeberg. GitLab and Azure DevOps do not accept it: they use PKCE and hold no secret. |
| `auth.providers[].tenant` | Azure DevOps only: tenant of Microsoft Entra ID. Default: `organizations`. |
| `auth.providers[].order` | Position of the button, from lowest to highest. Default: the order of the list. |
| `auth.providers[].visible` | `false` keeps the provider configured but neither offers nor publishes it. Default: `true`. |
| `auth.key_proxy` | Address of the service that delivers personal keys. Only for encrypted instances. |
| `admins` | Logins with the administration role: `login` for a github.com account, `host/login` for any other (`gitlab.com/ana`, `codeberg.org/ana`, `bitbucket.org/<account_id>`, `dev.azure.com/ana@example.com`). |

Unknown fields, repeated providers and invalid addresses stop the build with a message that names the field, for example `auth.providers.0.proxy`. The older short forms `auth.github` (`client_id` and `proxy`) and `auth.gitlab` (a list of `host` and `client_id`) still work and are equivalent to entries of `providers`.

Nothing in this block is secret and all of it is written to the public `data/config.json`, except `admins` on an encrypted instance. The administration tab **Sign-in** produces this block for you (see [Configure sign-in](page:guides/administrators/configure-sign-in)).

## Setups

### Public instance

For an instance whose data is published without encryption. **GitHub** needs a GitHub App and the sign-in service, which holds the client secret and exchanges the authorisation code for a token; the secret cannot be placed in the browser. **GitLab** needs no service: the browser uses the authorisation code flow with PKCE.

### Encrypted instance with the key service

For an instance with `encrypt: true`. Each person's data is encrypted with a personal key. After signing in, the sign-in service checks who the visitor is with the provider and returns the file and the key of that person, and nobody else's. Add the address of the service as `key_proxy`:

```yaml
encrypt: true
auth:
  providers:
    - { type: github, client_id: Iv23xxxx, proxy: https://wrapped.example.org }
  key_proxy: https://wrapped.example.org
admins: [github-login]
```

The build also writes the accounts file that the service needs. See [Encrypted instance](page:guides/developers/encrypted-instance).

### Personal links only

An instance without providers still opens personal links of an encrypted instance: the sign-in screen offers the personal link as its only action. An instance without providers, encryption or demo roles cannot be entered. The build log warns about both cases.

## Administrators

`admins` lists the logins that receive the administration role after signing in. A name without a server matches only a github.com account: the same user name on GitLab, Gitea, Codeberg, a GitHub Enterprise Server or any other platform needs its `host/login` entry. The role belongs to the account written in `admins`, not to the person: when a person has several accounts, only the listed ones administer, and the others open that person’s own Wrapped without the role. To administer with more than one account, list each of them; the build log names the accounts of an administrator that do not have the role. On an instance without encryption the list is public, because user names on these platforms are public; of a name that is an e-mail address, only the part before `@` is published. The site also publishes the identifiers of those accounts (`adminIds`), and recognises an administrator by identifier rather than by name. An e-mail sign-in name, as in Azure DevOps, is recognised only that way, so the account needs `tenant` and `subject` in `people`. An encrypted instance publishes an empty list: the role comes only from the sign-in service, through `worker-accounts.json`, so `key_proxy` is required to use the administration area (see [Encrypted instance](page:guides/developers/encrypted-instance)).
