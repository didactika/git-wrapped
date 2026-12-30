---
title: "Settings store"
summary: "Set up the private repository where the administration saves, the GitHub Apps that write to it and publish, and the build that reads it."
order: 40
---

The settings store is a private GitHub repository that holds `config/settings.yml` and, when there are rules, `config/rules.yml`. The sign-in service writes there what administrators save, and every build reads it on top of `config/wrapped.yml`, which remains the base. Every save is a commit, which is the history the administration shows.

The administration saves by itself when the configuration has `settings`, the data is encrypted (`encrypt: true`) and `auth.key_proxy` names the sign-in service. Saving is offered to administrators who sign in with GitHub or GitLab.

## 1. Create the store

Create a private repository, then write the first settings from the configuration and commit them in its `config` folder:

```sh
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped settings export --config config/wrapped.yml --dir settings-repository/config
```

The command does not overwrite existing settings, and e-mail addresses stay in the configuration file.

## 2. Let the sign-in service write

Create a GitHub App with the repository permissions **Contents: read and write** and **Metadata: read**, and install it only on the settings repository. Give the sign-in service (see [Sign-in service](page:reference/sign-in-service)):

| Variable | Value |
|---|---|
| `SETTINGS_REPOSITORY` | `owner/name` of the settings repository |
| `SETTINGS_APP_ID` | Identifier of the App |
| `SETTINGS_APP_KEY` | Its private key (PEM), kept as a secret |

## 3. Make the build read it

Add to `config/wrapped.yml` the folder where the build finds the store, relative to that file:

```yaml
settings:
  dir: ../settings/config
```

In GitHub Actions, add a read-only deploy key to the settings repository, keep its private part in the secret `SETTINGS_DEPLOY_KEY` of the site repository and check the store out before the build, as in [`deploy/github/settings-repository/build-step.yml`](https://github.com/didactika/git-wrapped/blob/main/deploy/github/settings-repository/build-step.yml). A build that cannot find the settings stops: the configuration file alone is never published in their place.

## 4. Publish after each save

Copy [`deploy/github/settings-repository/publish.yml`](https://github.com/didactika/git-wrapped/blob/main/deploy/github/settings-repository/publish.yml) to `.github/workflows/publish.yml` of the settings repository. It starts the publication of the site. It uses a second GitHub App with **Actions: read and write** and nothing else, installed only on the repository of the site, and needs:

| In the settings repository | Value |
|---|---|
| Variable `BUILD_REPOSITORY` | `owner/name` of the site repository |
| Variable `BUILD_WORKFLOW` | File of its publication, for example `wrapped.yml` |
| Variable `PUBLISH_APP_ID` | Identifier of the second App |
| Secret `PUBLISH_APP_KEY` | Its private key |

## Return to one file

This command writes the saved settings back into the configuration and removes `settings` from it:

```sh
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped settings import --config config/wrapped.yml --from settings/config
```
