---
title: "Settings store"
summary: "Choose where the administration saves (a private repository, a folder or a database) and set up the build that reads it."
order: 40
---

The settings store keeps what administrators save: `settings.yml` and, when there are rules, `rules.yml`. The sign-in service writes it, and every build reads it on top of `config/wrapped.yml`, which remains the base. It can be in one of three places:

| Place | Sign-in service | History |
|---|---|---|
| A private GitHub repository, in its `config` folder | Cloudflare Worker or container | One commit for each save. |
| A folder of a volume (`SETTINGS_DIR`) | Container only | One numbered revision for each save. |
| A database: PostgreSQL, MySQL, MariaDB or MongoDB (`SETTINGS_DATABASE_URL`) | Container only | One numbered revision for each save, added to `wrapped_settings`. |

Configure only one. With two configured, the container does not start. For a folder or a database, follow [Saving from the administration](page:guides/developers/self-hosted-deployment#saving-from-the-administration) in the self-hosted deployment guide; the steps below set up a repository.

The administration saves by itself when the configuration has `settings`, the data is encrypted (`encrypt: true`) and `auth.key_proxy` names the sign-in service. Saving is offered to administrators who sign in with GitHub or GitLab.

## A repository

### 1. Create the store

Create a private repository, then write the first settings from the configuration and commit them in its `config` folder:

```sh
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped settings export --config config/wrapped.yml --dir settings-repository/config
```

The command does not overwrite existing settings, and e-mail addresses stay in the configuration file.

### 2. Let the sign-in service write

Create a GitHub App with the repository permissions **Contents: read and write** and **Metadata: read**, and install it only on the settings repository. Give the sign-in service (see [Sign-in service](page:reference/sign-in-service)):

| Variable | Value |
|---|---|
| `SETTINGS_REPOSITORY` | `owner/name` of the settings repository |
| `SETTINGS_APP_ID` | Identifier of the App |
| `SETTINGS_APP_KEY` | Its private key (PEM), kept as a secret |

### 3. Make the build read it

Add to `config/wrapped.yml` the folder where the build finds the store, relative to that file:

```yaml
settings:
  dir: ../settings/config
```

In GitHub Actions, add a read-only deploy key to the settings repository, keep its private part in the secret `SETTINGS_DEPLOY_KEY` of the site repository and check the store out before the build, as in [`deploy/github/settings-repository/build-step.yml`](https://github.com/didactika/git-wrapped/blob/main/deploy/github/settings-repository/build-step.yml). A build that cannot find the settings stops: the configuration file alone is never published in their place.

### 4. Publish after each save

Copy [`deploy/github/settings-repository/publish.yml`](https://github.com/didactika/git-wrapped/blob/main/deploy/github/settings-repository/publish.yml) to `.github/workflows/publish.yml` of the settings repository. It starts the publication of the site. It uses a second GitHub App with **Actions: read and write** and nothing else, installed only on the repository of the site, and needs:

| In the settings repository | Value |
|---|---|
| Variable `BUILD_REPOSITORY` | `owner/name` of the site repository |
| Variable `BUILD_WORKFLOW` | File of its publication, for example `wrapped.yml` |
| Variable `PUBLISH_APP_ID` | Identifier of the second App |
| Secret `PUBLISH_APP_KEY` | Its private key |

## Bring the settings of a database to a build

The self-hosted synchronisation runs `settings pull` before each build. For a build that runs elsewhere, run it first, with the address of the database in `SETTINGS_DATABASE_URL`:

```sh
docker run --rm --user "$(id -u):$(id -g)" -e SETTINGS_DATABASE_URL -v "$PWD:/work" git-wrapped settings pull --dir settings --config config/wrapped.yml
```

It writes the newest revision into the folder, which `settings.dir` names relative to `config/wrapped.yml`, here `../settings`. With `--config`, and only when the database holds nothing yet, it writes the first settings there from the configuration.

## Return to one file

This command writes the saved settings back into the configuration and removes `settings` from it. `--from` is the folder that holds `settings.yml`; with a database, bring the settings to a folder first.

```sh
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped settings import --config config/wrapped.yml --from settings/config
```
