---
title: "Command line"
summary: "The commands of git-wrapped, their options and the environment variables they read."
order: 50
---

The package is not published on npm. Use the Docker image, or build a clone of the repository and run `node packages/cli/dist/cli.js` wherever this page writes `git-wrapped`:

```sh
git clone https://github.com/didactika/git-wrapped.git && cd git-wrapped
npm ci && npm run build
```

```sh
git-wrapped <command> [options]
```

| Command | What it does |
|---|---|
| `init [--dir .] [--platform github]` | Creates an example `config/wrapped.yml` with a source of the chosen [platform](page:reference/platforms). It never overwrites an existing file. |
| `sources list [--json]` | Prints the platforms: fields, token variable, minimum permissions and figures each one provides. |
| `collect --config <yml> [--cache f]` | Reads the sources and saves the data in a cache file (default `.wrapped/dataset.json`). |
| `build --config <yml> --out <dir>` | Computes, encrypts if asked and writes the site. |
| `archive-restore --config <yml>` | GitHub Actions only: brings the [archive of closed years](page:guides/administrators/keep-the-years) from the branch `wrapped-archive`. The Action runs it. |
| `notify --config <yml> [--dry-run]` | Sends the [notices](page:reference/configuration#notices) of the years that have opened; `--dry-run` prints them and contacts nobody. |
| `settings export --config <yml> --dir <dir>` | Writes the first [settings store](page:guides/developers/settings-store) from the configuration; it does not overwrite. |
| `settings import --config <yml> --from <dir>` | Writes the saved settings back into the configuration. |
| `demo --out <dir> [--modules list] [--domain d]` | Writes a site with a fictional person and organization, with the two demo roles. |
| `export --to <engine> [--config <yml>] [--from-cache] [--dry-run]` | Copies the data into a database of your own. Optional. See [Database export](page:reference/analytics). |
| `reminders --config <yml> [--remind 30d,14d,7d,3d,2d,1d] [--today YYYY-MM-DD]` | Prints the days left until `publish_on` and the reminder due today. |
| `settings export --config <yml> --dir <dir>` | Writes the first [saved settings](page:guides/developers/self-hosted-deployment#saving-from-the-administration) from the configuration into a folder. It never overwrites. |
| `settings import --config <yml> --from <dir>` | Writes the saved settings back into the configuration. |
| `settings pull --dir <dir> [--config <yml>]` | Writes the newest settings of the database of `SETTINGS_DATABASE_URL` into a folder. With `--config`, writes the first settings there when it holds none. |
| `i18n new <code> [--dir packages/web/src/locales]` | Copies the English texts to a new language file. |

## Options of `build`

| Option | Meaning |
|---|---|
| `--config` | Configuration file. Default `config/wrapped.yml`. |
| `--out` | Output folder. Default `dist`. |
| `--cache` | Cache of the collected data. It must lie outside the output folder. Default `.wrapped/dataset.json`. |
| `--from-cache` | Reuse the cache instead of reading the sources again. |
| `--keys-out` | File for the personal keys of an encrypted instance. It must lie outside the output folder. Neither file holds the master secret. Two more files are written next to it: `worker-accounts.json` and `worker-secrets.json`. |
| `--web` | Folder with the compiled web application, when it is not next to the command. |
| `--csp-connect` | Extra origins, separated by commas, that the site may contact. Sign-in addresses of the configuration are added by themselves. |
| `--csp-style-inline` | Allow style elements in the content security policy. |
| `--modules` | Extra [modules](page:guides/developers/modules), separated by commas, added to those of the configuration. |
| `--status-file` | File where a build that fails writes the state of the credentials, when one is missing or rejected. Its folder must exist. On an encrypted instance this file is not written: the copies for the administrators in the `admin` folder beside it are encrypted again, which needs the master key and `--keys-out`. |
| `--rebuild-years` | `all` or years separated by commas: compute those [archived years](page:guides/administrators/keep-the-years) again. |
| `--force` | With `--rebuild-years`, replace a year also when the sources give less than the archive holds. |
| `--forget` | Identifier of a person whose archived years are deleted. |
| `--require-master-key` | On an encrypted instance, stop without building when `WRAPPED_MASTER_KEY` is missing. The self-hosted synchronisation and the git-wrapped Action always use it. |

## Environment variables

| Variable | Used for |
|---|---|
| `GITHUB_TOKEN`, `GITLAB_TOKEN` and the like | Read-only tokens. Each [platform](page:reference/platforms) has its own name, which can be changed with `token_env` in each source. |
| `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY_FILE` or `GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_INSTALLATION_ID` | Read GitHub with a GitHub App instead of a token. See [Credentials](page:guides/developers/credentials). |
| `WRAPPED_MASTER_KEY` | Master secret of an encrypted instance (at least 256 bits, base64url). |
| `WRAPPED_MASTER_KEY_PREVIOUS` | The earlier master secret, for the one build that changes the key of the [archive](page:guides/administrators/keep-the-years#change-the-master-key). |
| `WRAPPED_MASTER_KEY_FILE` | Self-hosted synchronisation only: file that holds `WRAPPED_MASTER_KEY`. The command itself reads the variable, not the file. |
| `GITHUB_REPOSITORY` | In GitHub Actions: the repository that the **Sync** page starts. |
| `GW_WORKFLOW` | Name of the workflow file the **Sync** page starts. Default: the workflow that runs the build in GitHub Actions, or `wrapped.yml`. |

Every credential variable of a source, and `GITHUB_APP_PRIVATE_KEY`, can also be given as a file with the suffix `_FILE`, which takes precedence.

Tokens are read from the environment, never from the configuration file, and never appear in the output or the logs.



## Exit

A command that fails prints a message that names the problem and ends with a non-zero code. A configuration that is not valid stops the build with the name of the field.
