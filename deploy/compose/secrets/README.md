# Secrets

Create these files before `docker compose up`. They are not published: they are in `.gitignore`.

| File                         | Contents                                                                                                                                                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `github_client_secret`       | Client secret of the GitHub App (sign-in). Empty if GitHub is not used.                                                                                                                                                                           |
| `bitbucket_client_secret`    | Secret of the Bitbucket Cloud OAuth consumer (sign-in). Empty if not used.                                                                                                                                                                        |
| `worker_accounts.json`       | `{}` on a public instance and on the first start of an encrypted one; afterwards, the `worker-accounts.json` the build writes.                                                                                                                    |
| `master_key`                 | Encrypted instances (`encrypt: true`): the master key, created once. Empty on a public instance.                                                                                                                                                  |
| `github_app_private_key.pem` | Private key of the GitHub App that reads the organization. Empty if not used.                                                                                                                                                                     |
| `gitlab_token`               | GitLab group access token with an expiry date. Empty if not used.                                                                                                                                                                                 |
| `settings_database_url`      | Address of the database that keeps the settings of the administration. Only needed with `settings-database.yml`; give it the permissions of the files of the sign-in service (`chgrp 65532`), which the synchronisation reads through that group. |
| `neo4j_password`             | Password (eight characters or more) of the Neo4j of the optional `analytics` profile. Only needed with that profile.                                                                                                                              |

## Other credentials

Any source credential can be written in `.env` (`NAME='value'`, with single quotes so that Compose does not interpret `$` or `#`; if the value contains a single quote, use a file) or kept in a file inside `sources/` and pointed to in `.env` with `NAME_FILE=/run/credentials/file`. The file takes precedence over the variable; one that does not exist or is empty does not count. `docker-compose.yml` needs no change. The synchronisation and the export receive the whole `.env`: the secrets of the sign-in service go only in their files. Give those files the same permissions as the others (group 1000).

## Permissions

Each container uses an unprivileged user and only needs to read its files. On a Linux server, leave writing to the administrator, reading to the group of the container and nothing to the rest:

```sh
chmod 640 github_client_secret bitbucket_client_secret worker_accounts.json github_app_private_key.pem gitlab_token master_key
sudo chgrp 65532 github_client_secret bitbucket_client_secret worker_accounts.json   # sign-in service
sudo chgrp 1000 github_app_private_key.pem gitlab_token master_key                    # synchronisation
```

With the `analytics` profile, also apply `chmod 640 neo4j_password` and `sudo chgrp 1000 neo4j_password`. With rootless Docker or with `userns-remap` the identifiers of the host are different.

## Encrypted instance

1. Create the master key once and keep a copy in a secret manager:

   ```sh
   docker run --rm node:22-alpine node -p "require('crypto').randomBytes(32).toString('base64url')" > secrets/master_key
   ```

2. Leave `{}` in `secrets/worker_accounts.json` and start with `docker compose up -d --build`. Without a master key the synchronisation does not publish an encrypted instance.
3. When the log (`docker compose logs sync`) says that the site is published, hand the accounts to the sign-in service (from the `deploy/compose` folder):

   ```sh
   docker compose run --rm --no-deps -T --entrypoint cat sync /keys/worker-accounts.json > secrets/worker_accounts.json
   docker compose up -d --force-recreate auth
   ```

4. To hand out the personal links, copy the key file, send each person theirs (the address of the site followed by `/` and the `link` field) and delete the copy:

   ```sh
   umask 077
   docker compose run --rm --no-deps -T --entrypoint cat sync /keys/keys.json > keys.json
   ```

Repeat step 3 when people join or the `admins` list changes.
