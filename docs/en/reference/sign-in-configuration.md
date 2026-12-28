---
title: "Sign-in configuration"
summary: "The auth and admins keys, the providers, the setups for public and encrypted instances, and the permissions each sign-in asks for."
order: 20
---

Visitors sign in with GitHub or GitLab. Signing in identifies the person, opens their own Wrapped and, for the logins listed in `admins`, unlocks the administration area. A site built without an `auth` section has no providers: its sign-in screen tells administrators to add one, and personal links still work.

## What signing in does

- It tells the site who the visitor is, by their user name on GitHub or on a GitLab instance. The site matches that user name with the accounts of each person (see [People and accounts](page:reference/configuration#people-and-accounts)).
- On a public instance, it opens the visitor's own Wrapped and lets them add the data that the public build does not contain (see [Update your data](page:guides/update-your-data)).
- On an encrypted instance, it delivers the visitor's personal key, so they do not need a personal link.
- It gives the administration role to the logins listed in `admins`.

Only the providers listed in `auth.providers` that are visible are offered, in the configured order, and only those are published in `data/config.json`.

## Permissions

- **GitHub**: sign-in uses a GitHub App (see [Credentials](page:guides/developers/credentials)). Its token has no scopes: it can read what the App is installed on and the person can see, with the read-only permissions of the App. With an OAuth application the sign-in asks for `read:user`, and `repo` only when the person asks to include private repositories or an administrator opens a pull request or starts the synchronisation.
- **GitLab**: only the `read_user` scope.

The access token is kept in the session storage of the tab. It is not sent to any server other than GitHub, GitLab and the sign-in service described below, and it disappears when the tab is closed or the person signs out.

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
| `auth.providers[].type` | `github` or `gitlab`. |
| `auth.providers[].label` | Text of the button. Default: `GitHub`, or the address of the GitLab instance. |
| `auth.providers[].host` | GitLab only, including self-hosted instances. Default: `gitlab.com`. GitHub does not accept it. |
| `auth.providers[].client_id` | Public identifier of the application on that provider. Required. |
| `auth.providers[].proxy` | GitHub only, required: address of the [sign-in service](page:reference/sign-in-service) that exchanges the code for a token. GitLab does not accept it: it uses PKCE and holds no secret. |
| `auth.providers[].order` | Position of the button, from lowest to highest. Default: the order of the list. |
| `auth.providers[].visible` | `false` keeps the provider configured but neither offers nor publishes it. Default: `true`. |
| `auth.key_proxy` | Address of the service that delivers personal keys. Only for encrypted instances. |
| `admins` | Logins with the administration role: `login` for GitHub, `host/login` for GitLab. |

Unknown fields, repeated providers and invalid addresses stop the build with a message that names the field, for example `auth.providers.0.proxy`. The older short forms `auth.github` (`client_id` and `proxy`) and `auth.gitlab` (a list of `host` and `client_id`) still work and are equivalent to entries of `providers`.

Nothing in this block is secret and all of it is written to the public `data/config.json`. The administration tab **Sign-in** produces this block for you (see [Configure sign-in](page:guides/administrators/configure-sign-in)).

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

An instance without providers still opens personal links of an encrypted instance.

## Administrators

`admins` lists the logins that receive the administration role after signing in. In an encrypted instance the role is part of each entry in `worker-accounts.json`. The list is public, because user names on GitHub and GitLab are public.
