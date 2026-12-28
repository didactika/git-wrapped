# Sign-in

Visitors can sign in with GitHub or GitLab. Signing in identifies the person, opens their own Wrapped and, for the people listed in `admins`, unlocks the administration area. It is optional: a site without an `auth` section has no sign-in and works as before.

## What signing in does

- It tells the site who the visitor is, by their user name on GitHub or on a GitLab instance. The site matches that user name with the accounts of each person (see [People and accounts](configuration.md#people-and-accounts)).
- On a public instance, it opens the visitor's own Wrapped and lets them add the data that the public build does not contain.
- On an encrypted instance, it delivers the visitor's personal key, so they do not need a personal link.
- It gives the administration role to the logins listed in `admins`.

## Permissions requested

The site asks for the minimum:

| Permission | When | Why |
|---|---|---|
| `read:user` | Always (GitHub) | To read the user name. |
| `read_user` | Always (GitLab) | To read the user name. |
| `repo` | Only if the person chooses to include private repositories | To read the contributions to private repositories, in the browser. |

The access token is kept in the memory of the tab, or in the session storage of the tab. It is never written to disk by the site, it is not sent to any server other than GitHub, GitLab and the sign-in service described below, and it disappears when the tab is closed or the person signs out.

## Setups

There are three setups. Choose the one that matches your instance.

### Public instance with OAuth

For an instance whose data is published without encryption.

- **GitHub** needs an OAuth App and a small sign-in service (a Cloudflare Worker) that holds the application secret and exchanges the authorisation code for a token. The secret cannot be placed in the browser.
- **GitLab** needs no service: the browser uses the authorisation code flow with PKCE, which has no secret.

```yaml
auth:
  github: { client_id: Iv1.xxxx, proxy: https://wrapped-auth.example.workers.dev }
  gitlab:
    - { host: gitlab.example.com, client_id: abc }
admins: [github-login, other-login]
```

`client_id` is the public identifier of each application and `proxy` is the address of the sign-in service. Nothing in this block is secret and all of it is written to the public `data/config.json`.

### Encrypted instance with the key service

For an instance with `encrypt: true`. Each person's data is encrypted with a personal key. After signing in, the sign-in service checks who the visitor is with the provider and returns the file and the key of that person, and nobody else's.

```yaml
encrypt: true
auth:
  github: { client_id: Iv1.xxxx, proxy: https://wrapped-auth.example.workers.dev }
  gitlab: [{ host: gitlab.example.com, client_id: abc }]
  key_proxy: https://wrapped-auth.example.workers.dev
admins: [github-login]
```

For the service to know each key, the build writes a file with the accounts of every person next to the personal keys:

```sh
WRAPPED_MASTER_KEY=<43 characters in base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

This also writes `.wrapped/worker-accounts.json`: a map from `github:<login>` or `gitlab:<host>:<login>` (lower case) to `{ file, key, admin }`. It is stored in the service as the secret `ACCOUNTS` and is never published, like `keys.json`. Run the build again and update the secret whenever the master key changes or people are added. Personal links keep working as an alternative.

### No sign-in

Leave `auth` out. The site works as before: public data is visible to everyone, and private data can still be loaded with a token pasted by the person (see [Privacy and access](privacy-and-access.md)).

## Setting up the service and the applications

The step-by-step guide covers creating the GitHub OAuth App, the GitLab application, the Cloudflare token and deploying the service with Docker, without installing anything on your computer. It is in the [`auth/worker`](https://github.com/didactika/git-wrapped/tree/main/auth/worker) folder of the repository.

## Administrators

`admins` lists logins (GitHub or GitLab) that receive the administration role after signing in. In an encrypted instance the role is part of each entry in `worker-accounts.json`. The list is public, because user names on GitHub and GitLab are public.
