---
title: "Credentials"
summary: "Create the GitHub App, the GitLab application and the tokens that git-wrapped needs, with the least permission for each, and rotate them."
order: 20
---


git-wrapped never needs a personal access token. It uses three kinds of credentials, each with the least permission it needs:

| Purpose | GitHub | GitLab |
|---|---|---|
| Reading the organization during the build | GitHub App installation token (valid for one hour) | Group access token with an expiry date |
| Letting people sign in | The same GitHub App (user authorisation) | OAuth application (PKCE, no secret) |
| Public demo or public repositories only | The `GITHUB_TOKEN` that Actions provides | None |

## GitHub App

One App serves both purposes. Create it in the organization that owns the repositories.

1. Open the organization, **Settings**, **Developer settings**, **GitHub Apps**, **New GitHub App**.
2. **GitHub App name**: for example `Wrapped`. **Homepage URL**: the address of your site, for example `https://wrapped.example.org`.
3. **Callback URL**: the address of your site with a final slash, `https://wrapped.example.org/`. Leave **Request user authorization (OAuth) during installation** and **Enable Device Flow** cleared.
4. Keep **Expire user authorization tokens** selected. The site keeps the token in the tab only and does not use refresh tokens.
5. **Webhook**: clear **Active**. The App receives no events.
6. **Repository permissions**, all **Read-only**:

   | Permission | Why |
   |---|---|
   | Contents | Commits and languages. |
   | Pull requests | Pull requests and reviews. |
   | Issues | Issues opened and closed. |
   | Metadata | Required by GitHub, granted automatically. |

   Leave every other permission, including all organization and account permissions, as **No access**.
7. **Where can this GitHub App be installed?**: **Only on this account**. Select **Create GitHub App**.
8. On the App page, copy the **App ID** and the **Client ID**. Select **Generate a new client secret** and copy it now. Select **Generate a private key**: a `.pem` file is downloaded.
9. Select **Install App**, choose the organization and **All repositories** (or only the ones to include). The number at the end of the installation address (`.../settings/installations/12345678`) is the **installation ID**.

What each value is for:

| Value | Where it goes |
|---|---|
| Client ID | `auth.providers[].client_id` in `config/wrapped.yml` and `GITHUB_CLIENT_ID` of the sign-in service. Public. |
| Client secret | `GITHUB_CLIENT_SECRET` of the sign-in service only. Secret. |
| App ID, installation ID, private key | The synchronisation. Secret (the private key). |

### Reading the organization in GitHub Actions

Store the Client ID as a repository variable (`WRAPPED_APP_CLIENT_ID`) and the private key as a secret (`WRAPPED_APP_PRIVATE_KEY`). The git-wrapped Action creates a short-lived installation token with `actions/create-github-app-token`, pinned to a fixed commit, and uses it as `GITHUB_TOKEN`:

```yaml
- uses: actions/checkout@v4
- uses: didactika/git-wrapped@main
  with:
    app-client-id: ${{ vars.WRAPPED_APP_CLIENT_ID }}
    app-private-key: ${{ secrets.WRAPPED_APP_PRIVATE_KEY }}
```

The token is limited to read access on contents, pull requests and issues, expires within one hour and is revoked when the job ends. `app-owner` selects another organization (default: the owner of the repository).

### Long collections

A collection can last more than one hour, above all when it waits for a usage limit, and an installation token is valid for one hour. When git-wrapped has the credentials of the App, as with the variables below, it creates a new token five minutes before the current one expires, after a long wait and once if GitHub rejects it.

The token that the Action creates with `app-client-id` reaches git-wrapped already made and cannot be renewed: a collection that lasts longer ends with an error that says so. For those cases, give the credentials of the App to the Action as environment variables instead of the `app-client-id` and `app-private-key` inputs:

```yaml
- uses: didactika/git-wrapped@main
  env:
    GITHUB_APP_ID: ${{ vars.WRAPPED_APP_CLIENT_ID }}
    GITHUB_APP_PRIVATE_KEY: ${{ secrets.WRAPPED_APP_PRIVATE_KEY }}
```

In this form the private key is available to the whole step of the Action, so it must be that of an App with read permissions only. The organization is taken from `sources`, so `app-owner` is not used. A job of GitHub Actions lasts six hours at most.

### Reading the organization outside Actions

Docker, Docker Compose and Kubernetes builds read the same App from environment variables:

| Variable | Meaning |
|---|---|
| `GITHUB_APP_ID` | App ID. |
| `GITHUB_APP_PRIVATE_KEY_FILE` or `GITHUB_APP_PRIVATE_KEY` | Private key (a file is preferred). |
| `GITHUB_APP_INSTALLATION_ID` | Optional. If omitted it is looked up from the organization name in `sources`. |

git-wrapped creates the token with read access to Contents, Pull requests, Issues and Metadata only, whatever else the App is allowed to do. Contents is required: without it the build ends with an error that names the permission. Without Pull requests or Issues the build continues and writes a warning in its log.

When the variable named by `token_env` (`GITHUB_TOKEN` by default) is set, it takes precedence over the App.

### Rotation

- **Private key**: generate a second key on the App page, update the secret, run the synchronisation, then delete the first key.
- **Client secret**: generate a second secret, update `GITHUB_CLIENT_SECRET` in the sign-in service, then delete the first.
- Installation tokens and user tokens expire by themselves and need no rotation. Signing out of the site also revokes the user token through the sign-in service.

## Public demo or public repositories

With `visibility: public` only public repositories are read. In GitHub Actions, the `GITHUB_TOKEN` that every workflow receives is enough:

```yaml
- uses: didactika/git-wrapped@main
  env: { GITHUB_TOKEN: "${{ secrets.GITHUB_TOKEN }}" }
```

## GitLab

### Sign-in

1. Open GitLab, **Preferences**, **Applications**, **Add new application**. A group or an administrator can create it for a group or for the whole instance instead.
2. **Name**: `Wrapped`. **Redirect URI**: the address of your site with a final slash.
3. Clear **Confidential**: the browser uses PKCE and holds no secret.
4. In **Scopes** select only `read_user`.
5. Copy the **Application ID** into `auth.providers[].client_id`. Repeat on each GitLab instance, including self-hosted ones.

### Reading the groups

1. Open the group, **Settings**, **Access tokens**, **Add new token**.
2. **Token name**: `wrapped`. **Expiration date**: the shortest period you are willing to rotate, never more than your instance allows (365 days by default). A token without expiry is not accepted by recent GitLab versions.
3. **Role**: Reporter. **Scopes**: `read_api` and `read_repository`.
4. Copy the token into the secret `GITLAB_TOKEN` (or the variable named by `token_env` in the source). It is shown once.

A group token reads the group and its subgroups. For several top-level groups create one token for each and give each source its own `token_env`.

### Rotation

GitLab emails the group owners before a token expires. To rotate: create the new token, update the secret, run the synchronisation, then revoke the old one. With the API, `POST /groups/<id>/access_tokens/<token id>/rotate` creates the replacement and revokes the previous token in one step. Put the expiry date in your team calendar.
