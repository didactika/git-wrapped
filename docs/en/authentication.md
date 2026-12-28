# Sign-in

Visitors can sign in with GitHub or GitLab. Signing in identifies the person, opens their own Wrapped and, for the people listed in `admins`, unlocks the administration area. It is optional: a site without an `auth` section has no sign-in and works as before.

## What signing in does

- It tells the site who the visitor is, by their user name on GitHub or on a GitLab instance. The site matches that user name with the accounts of each person (see [People and accounts](configuration.md#people-and-accounts)).
- On a public instance, it opens the visitor's own Wrapped and lets them add the data that the public build does not contain.
- On an encrypted instance, it delivers the visitor's personal key, so they do not need a personal link.
- It gives the administration role to the logins listed in `admins`.

Only the providers listed in `auth.providers` are offered, in the configured order, and only those are published in `data/config.json`.

## Permissions

- **GitHub**: sign-in uses a GitHub App (see [Credentials](credentials.md)). The token has no scopes: it can read what the App is installed on and the person can see, with the read-only permissions of the App.
- **GitLab**: only the `read_user` scope.

The access token is kept in the memory of the tab, or in the session storage of the tab. It is never written to disk by the site, it is not sent to any server other than GitHub, GitLab and the sign-in service described below, and it disappears when the tab is closed or the person signs out.

## Providers

```yaml
auth:
  providers:
    - { type: github, label: GitHub, client_id: Iv23xxxx, proxy: https://wrapped.example.org }
    - { type: gitlab, label: Company GitLab, host: gitlab.example.com, client_id: abc, order: 2 }
    - { type: gitlab, host: gitlab.com, client_id: def, visible: false }
admins: [github-login, other-login]
```

| Field | Meaning |
|---|---|
| `type` | `github` or `gitlab`. |
| `label` | Text of the button. Default: `GitHub`, or the address of the GitLab instance. |
| `host` | GitLab only, including self-hosted instances. Default: `gitlab.com`. GitHub does not accept it. |
| `client_id` | Public identifier of the application on that provider. Required. |
| `proxy` | GitHub only, required: address of the sign-in service that exchanges the code for a token. GitLab does not accept it: it uses PKCE and holds no secret. |
| `order` | Position of the button, from lowest to highest. Default: the order of the list. |
| `visible` | `false` keeps the provider configured but neither offers nor publishes it. Default: `true`. |

Unknown fields, repeated providers and invalid addresses stop the build with a message that names the field, for example `auth.providers.0.proxy: es obligatorio con GitHub`. The older short forms `auth.github` and `auth.gitlab` still work and are equivalent to entries of `providers`.

Nothing in this block is secret and all of it is written to the public `data/config.json`.

## Setups

### Public instance

For an instance whose data is published without encryption. **GitHub** needs a GitHub App and the sign-in service, which holds the client secret and exchanges the authorisation code for a token; the secret cannot be placed in the browser. **GitLab** needs no service: the browser uses the authorisation code flow with PKCE.

### Encrypted instance with the key service

For an instance with `encrypt: true`. Each person's data is encrypted with a personal key. After signing in, the sign-in service checks who the visitor is with the provider and returns the file and the key of that person, and nobody else's. With GitHub, the service accepts only tokens issued to the GitHub App whose Client ID and client secret it holds (`GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`) and rejects any other token with `401`. Add the address of the service as `key_proxy`:

```yaml
encrypt: true
auth:
  providers:
    - { type: github, client_id: Iv23xxxx, proxy: https://wrapped.example.org }
  key_proxy: https://wrapped.example.org
admins: [github-login]
```

For the service to know each key, the build writes a file with the accounts of every person next to the personal keys:

```sh
WRAPPED_MASTER_KEY=<43 characters in base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

This also writes `.wrapped/worker-accounts.json`: a map from `github:<login>` or `gitlab:<host>:<login>` (lower case) to `{ file, key, admin }`. The service reads it as the secret `ACCOUNTS`. It is never published, like `keys.json`. Build again and update the secret whenever the master key changes or people are added. Personal links keep working as an alternative.

### No sign-in

Leave `auth` out. The site works as before: public data is visible to everyone, and private data can still be loaded with a token pasted by the person (see [Privacy and access](privacy-and-access.md)).

## The sign-in service

It is one piece of code with two ways to run it: as a Cloudflare Worker or as a small container (a Node server with a non-root user, a read-only file system and a health check). It stores nothing, logs no token, accepts only the origins you list, limits the rate per address and answers with security headers. Deployment steps, variables and security measures are in [Self-hosted deployment](deployment.md); the Cloudflare steps are in the [`auth/worker`](https://github.com/didactika/git-wrapped/tree/main/auth/worker) folder of the repository.

## Administrators

`admins` lists logins (GitHub or GitLab) that receive the administration role after signing in. In an encrypted instance the role is part of each entry in `worker-accounts.json`. The list is public, because user names on GitHub and GitLab are public.
