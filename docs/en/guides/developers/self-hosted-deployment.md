---
title: "Self-hosted deployment"
summary: "Run the site, the sign-in service and the scheduled synchronisation on your own servers with Docker Compose, Kubernetes or Helm."
order: 10
---


A self-hosted instance has three parts:

| Part | What it does | Image |
|---|---|---|
| Site | Serves the static Wrapped. | `nginxinc/nginx-unprivileged` |
| Sign-in service | Exchanges the sign-in code for a token and delivers personal keys. Optional. | Built from `auth/worker` |
| Synchronisation | Reads the configured sources on a schedule, builds the site and publishes it. | Built from the `sync` target of the `Dockerfile` |

All three run as an unprivileged user, with a read-only file system, no Linux capabilities and no secrets in the image. Secrets reach the containers only through environment variables or files mounted from a secret store. Create the credentials first (see [Credentials](page:guides/developers/credentials)) and write `config/wrapped.yml` (see [Configuration](page:reference/configuration)).

Build the images from a clone of the repository and push them to your registry:

```sh
docker build -f auth/worker/Dockerfile -t registry.example.org/git-wrapped-auth:1 .
docker build --target sync -t registry.example.org/git-wrapped-sync:1 .
```

## Docker Compose

The `deploy/compose` folder starts the three parts. The site container also forwards the paths of the sign-in service (`/github/token`, `/key`, `/admin/…` and the others), so the site and the service share one address and `proxy` is the address of the site itself.

1. Copy `.env.example` to `.env` and fill in `SITE_URL`, `GITHUB_CLIENT_ID`, `GITHUB_APP_ID` and, if needed, `GITHUB_APP_INSTALLATION_ID` and `GITLAB_HOSTS` (each entry as `host=client_id`). Sign-in with other [platforms](page:reference/platforms) uses `GITEA_HOSTS`, `BITBUCKET_CLIENT_ID` (with the secret file `bitbucket_client_secret`), `AZURE_CLIENT_ID` and `AZURE_TENANTS`. Credentials of other sources go in the same `.env`, written as `NAME='value'`, or as files in `secrets/sources/`; client secrets and keys of the sign-in service go only in their files, never in `.env`; the synchronisation receives both (Docker Compose 2.24 or later). See [Where each deployment keeps a credential](page:guides/developers/credentials).
2. Create every file listed in `secrets/README.md` (client secrets, accounts, master key, App private key, GitLab token). Leave a file empty when it does not apply; `worker_accounts.json` contains `{}` on a public instance. The same file explains which permissions each one needs on Linux.
3. Put your `wrapped.yml` in the folder named by `CONFIG_DIR`.
4. Start it:

   ```sh
   docker compose up -d --build
   ```

The synchronisation builds the site at start and then every `SYNC_INTERVAL_SECONDS` (one week by default). Each build is written to its own folder and published by an atomic switch, so visitors never see a half-built site; if a build fails, the previous site stays. The site listens on port 8080 without TLS: place a reverse proxy (Caddy, Traefik, nginx) with a certificate in front of it. Add `set_real_ip_from` for its address if it is outside the private ranges already listed in `nginx.conf`. Every service has a memory and processor limit (see [Sizing](#sizing)).

## Kubernetes

The `deploy/kubernetes` folder holds plain manifests (namespace, configuration, storage, sign-in service, site, scheduled synchronisation and Ingress), validated against the Kubernetes 1.30 schemas. Replace the images, the host names and the example values, create the Secrets and apply:

```sh
kubectl apply -f 00-namespace.yaml -f 10-config.yaml -f 30-storage.yaml
kubectl -n git-wrapped create secret generic wrapped-auth --from-literal=github-client-secret='...' --from-literal=accounts='{}'
kubectl -n git-wrapped create secret generic wrapped-sync --from-file=github-app-private-key=app.pem --from-literal=gitlab-token='...'
kubectl apply -f 40-auth.yaml -f 50-web.yaml -f 60-sync.yaml -f 70-ingress.yaml
kubectl -n git-wrapped create job --from=cronjob/wrapped-sync wrapped-sync-first
```

Set `GITHUB_APP_ID` in `60-sync.yaml` to the identifier of your App; it is empty in the file. The site is empty until the first synchronisation finishes. The `git-wrapped` namespace enforces the `restricted` Pod Security level, and every container satisfies it. The volumes are `ReadWriteOnce`: the CronJob is scheduled on the same node as the site through pod affinity. With a `ReadWriteMany` storage class, remove that affinity.

Credentials of other sources go in the optional Secret `wrapped-credentials`, one key for each variable:

```sh
kubectl -n git-wrapped create secret generic wrapped-credentials --from-literal=GITEA_TOKEN='...'
```

## Helm

The chart in `deploy/helm/git-wrapped` renders the same resources from values. It never creates Secrets: it references existing ones.

```sh
helm install wrapped deploy/helm/git-wrapped -n git-wrapped --create-namespace \
  --set site.url=https://wrapped.example.org \
  --set auth.image.repository=registry.example.org/git-wrapped-auth \
  --set auth.githubClientId=Iv23xxxx \
  --set auth.existingSecret=wrapped-auth \
  --set sync.image.repository=registry.example.org/git-wrapped-sync \
  --set sync.githubApp.id=123456 \
  --set sync.existingSecret=wrapped-sync \
  --set ingress.enabled=true --set ingress.host=wrapped.example.org \
  --set ingress.tls.enabled=true --set ingress.tls.secretName=wrapped-tls \
  --set-file config=config/wrapped.yml
```

| Value | Meaning |
|---|---|
| `site.url` | Public address of the site. Required. Becomes the only allowed origin. |
| `config` | Content of `config/wrapped.yml`. |
| `files` | Modules and their files, by path relative to `wrapped.yml` (see [Modules](#modules)). |
| `auth.enabled`, `auth.image.*`, `auth.githubClientId`, `auth.gitlabHosts`, `auth.allowedOrigins` | The sign-in service. |
| `auth.rateLimitPerMinute`, `auth.trustedProxies` | Rate limit per address and number of trusted proxies in front of the service. |
| `auth.existingSecret` | Secret with the keys `github-client-secret`, `accounts` and, for Bitbucket Cloud, `bitbucket-client-secret`. |
| `sync.tokenFiles` | Token variables of other sources and the key of the Secret that holds each one, for example `GITEA_TOKEN: gitea-token`. |
| `sync.credentialsSecret` | Optional Secret whose keys are credential variables of the sources. Default: `<release>-git-wrapped-credentials`. |
| `sync.enabled`, `sync.image.*`, `sync.schedule` | The synchronisation and its cron schedule (UTC). |
| `sync.activeDeadlineSeconds` | Maximum time of each synchronisation, in seconds (21600: six hours). It includes the waits for usage limits. |
| `sync.githubApp.id`, `sync.githubApp.installationId` | The GitHub App that reads the organization. |
| `sync.existingSecret` | Secret with the keys `github-app-private-key`, `gitlab-token` and, for encrypted instances, `master-key`. |
| `sync.archive.enabled`, `sync.archive.size`, `sync.archive.existingClaim` | Private volume for the [archive of closed years](page:guides/administrators/keep-the-years), mounted at `/archive`. |
| `sync.keys.enabled`, `sync.keys.size`, `sync.keys.existingClaim` | Private volume for the personal keys of an encrypted instance (see [Encrypted instances](#encrypted-instances)). |
| `sync.analyticsExport` | Database export after each build (see [Database export](page:reference/analytics)). |
| `networkPolicy.enabled`, `networkPolicy.ingressFrom`, `networkPolicy.authEgressPorts` | Network policies (see [Network policies](#network-policies)). |
| `persistence.*` | Size, storage class, access mode or an existing claim for the site volume. |
| `ingress.*` | Class, annotations, host and TLS. The paths of the sign-in service go to it and everything else to the site. |

Run `helm lint` and `helm template` with your values before installing.


## Modules

Both images compile [modules](page:guides/developers/modules). In the command line image the working directory is `/work`, so the paths in `modules` start at the mounted folder. The synchronisation works in the folder of `wrapped.yml` (`/config`): paths in `modules`, and the files that a module reads, start there and must stay inside it. With `modules: [./modules/talks]`, the files are:

```text
wrapped.yml
modules/talks/index.ts
data/talks.json
```

- **Docker Compose:** place those files in the folder named by `CONFIG_DIR`.
- **Kubernetes:** keep those files in a second ConfigMap, `wrapped-files`. Keys cannot contain `/`, so each file gets a short key:

  ```sh
  kubectl -n git-wrapped create configmap wrapped-files \
    --from-file=talks.ts=modules/talks/index.ts --from-file=talks.json=data/talks.json \
    --dry-run=client -o yaml | kubectl apply -f -
  ```

  In `60-sync.yaml`, replace the `config` volume with one that joins both ConfigMaps and gives each key its path, then apply the file again:

  ```yaml
  - name: config
    projected:
      sources:
        - configMap: { name: wrapped-config, items: [{ key: wrapped.yml, path: wrapped.yml }] }
        - configMap:
            name: wrapped-files
            items:
              - { key: talks.ts, path: modules/talks/index.ts }
              - { key: talks.json, path: data/talks.json }
  ```

- **Helm:** give each file in the `files` value, by its path relative to `wrapped.yml`:

  ```sh
  --set-file "files.modules/talks/index\.ts=modules/talks/index.ts"
  ```

A ConfigMap holds 1 MiB at most.

## Encrypted instances

With `encrypt: true` the synchronisation needs a **master key that never changes**. It does not publish an encrypted site without one, because every personal link would change on each build. Create the key once and keep a copy in a secret manager:

```sh
node -p "require('crypto').randomBytes(32).toString('base64url')"
```

Each build writes `keys.json` (personal links) and `worker-accounts.json` (accounts for the sign-in service) to a private volume that neither the site nor the sign-in service mounts. After the first build, and whenever people or administrators change or an account changes its user name, copy `worker-accounts.json` to the sign-in service. The format of both files and the two ways to deliver the keys are described in [Encrypted instance](page:guides/developers/encrypted-instance).

### With Docker Compose

1. Write the key to `secrets/master_key`, leave `{}` in `secrets/worker_accounts.json` and start the services.
2. When the log of `sync` says that the site is published, hand the accounts to the sign-in service, from the `deploy/compose` folder:

   ```sh
   docker compose run --rm --no-deps -T --entrypoint cat sync /keys/worker-accounts.json > secrets/worker_accounts.json
   docker compose up -d --force-recreate auth
   ```

3. To send the personal links, copy `keys.json`, send each person the address of the site followed by `/` and their `link`, and delete the copy:

   ```sh
   umask 077
   docker compose run --rm --no-deps -T --entrypoint cat sync /keys/keys.json > keys.json
   ```

### With Kubernetes

1. Add the key to the Secret of the synchronisation with `--from-file=master-key=master-key` when you create `wrapped-sync`, and delete the local file.
2. Apply the manifests and run the first synchronisation as described in [Kubernetes](#kubernetes).
3. Copy the accounts with the temporary pod of `keys-reader.yaml` (set its image first), and delete the pod:

   ```sh
   kubectl apply -f keys-reader.yaml
   kubectl -n git-wrapped wait --for=condition=Ready pod/wrapped-keys-reader
   kubectl -n git-wrapped exec wrapped-keys-reader -- cat /keys/worker-accounts.json > worker-accounts.json
   kubectl -n git-wrapped delete pod wrapped-keys-reader
   ```

4. Replace the Secret of the sign-in service and restart it:

   ```sh
   kubectl -n git-wrapped create secret generic wrapped-auth --from-literal=github-client-secret='...' \
     --from-file=accounts=worker-accounts.json --dry-run=client -o yaml | kubectl apply -f -
   kubectl -n git-wrapped rollout restart deployment/wrapped-auth
   ```

To send the personal links, read `/keys/keys.json` in the same way. Delete the local copies afterwards.

### With Helm

1. Create the Secret of `sync.existingSecret` with the key `master-key`, and the Secret of `auth.existingSecret` with `accounts` set to `{}`.
2. Install with `--set sync.keys.enabled=true`.
3. Follow steps 3 and 4 of [With Kubernetes](#with-kubernetes) with your namespace. In `keys-reader.yaml`, set `claimName` to `<release>-git-wrapped-keys` (the release name alone when it already contains `git-wrapped`). The Deployment of the sign-in service is named `<release>-git-wrapped-auth`.

## Saving from the administration

Besides showing the data, the administration of an encrypted instance can save its changes. It needs an administrator who signs in with GitHub or GitLab. It is off until you choose where to save:

| Place | What it keeps | When to use it |
|---|---|---|
| A folder in a volume | The current files and every earlier revision. | A single server or a cluster with one volume. |
| A database: PostgreSQL, MySQL, MariaDB or MongoDB | One table or collection, `wrapped_settings`, to which revisions are only added. | You already run a database with backups. |

Choose one. With two configured, the sign-in service does not start.

In both cases, add this to `wrapped.yml`, so that the builds use what is saved:

```yaml
settings: { dir: /settings }
```

The synchronisation publishes the site again after a save: it checks the settings every minute (`SETTINGS_POLL_SECONDS`) in Compose, and every five minutes with the Helm chart. It keeps publishing on its usual interval as well. The first time, when nothing has been saved yet, it writes the first settings from `wrapped.yml`.

### In a volume

With Docker Compose, set `SETTINGS_DIR=/settings` in `.env` and start:

```sh
docker compose up -d --build
```

With Helm, set `settings.store=local`. With the plain manifests, uncomment the lines marked as optional in `30-storage.yaml`, `40-auth.yaml` and `60-sync.yaml`.

The folder belongs to the user of the sign-in service (65532) and its group, which the synchronisation joins. Change the settings in the administration only: a file edited by hand is replaced by the next save.

### In a database

Create an empty database and a user for it. The first synchronisation creates the table, so it needs permission to create it; afterwards the user needs only permission to read and add rows (`SELECT` and `INSERT`, or `find` and `insert`).

The address is written as `postgresql://user:password@server:5432/database`, `mysql://…` (also for MariaDB), `mongodb://…` or `mongodb+srv://…`. The connection is encrypted and the certificate of the server is verified, except on the same machine or on the hosts listed in `SETTINGS_DATABASE_PLAINTEXT_HOSTS`. When the certificate is signed by an authority of your own, give the sign-in service and the synchronisation its file with `NODE_EXTRA_CA_CERTS`.

With Docker Compose, write the address in `secrets/settings_database_url` and add the second file:

```sh
docker compose -f docker-compose.yml -f settings-database.yml up -d --build
```

With Helm, create a Secret with the key `database-url` (and, optionally, `database-password`) and set `settings.store=database` and `settings.existingSecret`. With network policies, add the port of the database to `networkPolicy.authEgressPorts`.

## Synchronisation variables

| Variable | Default | Meaning |
|---|---|---|
| `CONFIG` | `/config/wrapped.yml` | Configuration file. Relative paths start at its folder. |
| `SITE_DIR` | `/site` | Volume of the site: `releases/` holds the builds and `current` points to the published one. |
| `CACHE` | `/tmp/wrapped-dataset.json` | Data collected by the last build. It must lie outside the site folder. |
| `KEYS_OUT` | none | File for the personal keys of an encrypted instance; `worker-accounts.json` is written next to it. It must lie outside `SITE_DIR`. Compose, the Kubernetes manifests and the chart (with `sync.keys.enabled`) set `/keys/keys.json`. |
| `GW_DEPLOYMENT` | detected | Deployment that the administration area describes: `compose`, `kubernetes`, `github-actions`, `gitlab-ci` or `manual`. Compose, the manifests and the chart set it. |
| `WRAPPED_MASTER_KEY_FILE` | none | File with the master key of an encrypted instance. `WRAPPED_MASTER_KEY` is accepted too. |
| `SYNC_ONCE` | `0` | With `1`, build once and end (CronJob). |
| `SYNC_INTERVAL_SECONDS` | `604800` | Time between builds when the process stays running (Compose). |
| `SYNC_RETRY_SECONDS` | `600` | Wait after a failed build when the process stays running. |
| `KEEP_RELEASES` | `2` | Number of builds kept in `releases/`. |
| `SETTINGS_DIR` | none | Folder of the [saved settings](#saving-from-the-administration). When set, the site is published again after they change. |
| `SETTINGS_DATABASE_URL` or `SETTINGS_DATABASE_URL_FILE` | none | Database of the saved settings; they are copied into `SETTINGS_DIR` (`/settings`) before each build. |
| `SETTINGS_POLL_SECONDS` | `60` | How often the settings are checked when the process stays running. |
| `SYNC_IF_DUE` | `0` | With `SYNC_ONCE` and `SETTINGS_DIR`: build only if the settings changed, the interval passed or the last build failed. |
| `SYNC_TASK` | none | With `export`, only copy the data to the database. |
| `ANALYTICS_EXPORT` | none | Database engine to copy the data to after publishing (see [Database export](page:reference/analytics)). |

The variables of the sources (`GITHUB_APP_ID`, tokens) are listed in [Command line](page:reference/command-line). The synchronisation also reads every token, password, API key, SSH key and known hosts variable from a file when you give it with the suffix `_FILE`. In Compose, set `SYNC_INTERVAL_SECONDS`, `SYNC_RETRY_SECONDS` and `KEEP_RELEASES` in `.env`.

## Upgrade

1. Read the [changelog](https://github.com/didactika/git-wrapped/blob/main/CHANGELOG.md) and save a [backup](#backup-and-restore).
2. Update your clone of the repository.
3. Apply the new version:
   - **Docker Compose:** `docker compose up -d --build` in `deploy/compose`. Then `docker compose restart sync` to publish with the new version at once.
   - **Kubernetes:** build and push the images with a new tag, set it in the manifests and apply them, `30-storage.yaml` first.
   - **Helm:** build and push the images with a new tag and run `helm upgrade` with your values and the new tags.

An installation made before the private keys volume existed also needs, in Compose, the file `secrets/master_key` (empty on a public instance); in Kubernetes, the `wrapped-keys` claim of `30-storage.yaml`; in Helm, `sync.keys.enabled=true` instead of `sync.keysOut`, on encrypted instances.

## Rollback

- **A build with wrong data.** The previous builds stay in `releases/`. With Docker Compose, stop the synchronisation and point `current` to an earlier one:

  ```sh
  docker compose stop sync
  docker compose run --rm --no-deps -T --entrypoint ls sync /site/releases
  docker compose run --rm --no-deps -T --entrypoint sh sync -c 'ln -sfn releases/<name> /site/current.tmp && mv -T /site/current.tmp /site/current'
  ```

  The next start of `sync` builds and publishes again, so correct the cause first. In Kubernetes and Helm, suspend the CronJob, correct the cause and run a new job.
- **A new version that does not work.** Return your clone to the earlier version and build again (Compose), or set the earlier image tags and apply (Kubernetes), or run `helm rollback` (Helm).

The master key does not change in a rollback, so personal links keep working.

## Backup and restore

| What | Where | Needed to restore |
|---|---|---|
| Configuration and secrets, including the master key | Your `config` folder, `secrets/` or the Secrets of the cluster | Yes. Without the master key every personal link changes. |
| Site | Volume `site` (`wrapped-site` in Kubernetes) | No: the next build creates it again from the sources. Back it up to keep figures of repositories that may be deleted. |
| Keys | Volume `keys` (`wrapped-keys` in Kubernetes) | No: a build with the same master key and configuration writes the same keys. |
| [Archive of closed years](page:guides/administrators/keep-the-years), if on | Volume `archive` (`wrapped-archive` in Kubernetes) | Yes, for years whose sources are gone. |
| Saved settings, if on | Volume `settings`, or the database that holds them | Yes: what was saved from the administration is only there. |
| Database export | Volume `neo4j-data` (profile `analytics`) | No: `git-wrapped export` fills it again. |

With Docker Compose the volumes are named `git-wrapped_<volume>`. To save one and restore it, with the services stopped (`docker compose stop`):

```sh
docker run --rm -v git-wrapped_site:/volume:ro -v "$PWD:/backup" alpine tar -C /volume -czf /backup/site.tgz .
docker run --rm -v git-wrapped_site:/volume -v "$PWD:/backup" alpine tar -C /volume -xzf /backup/site.tgz
```

A backup of the `keys` volume contains every personal key: encrypt it and restrict who can read it. In Kubernetes use the volume snapshots of your storage class.

## Sizing

| Service | Memory limit | Processor limit (Compose) |
|---|---|---|
| Site | 128 MiB | 0.5 |
| Sign-in service | 128 MiB | 0.5 |
| Synchronisation and export | 1 GiB | 1 |
| Neo4j (profile `analytics`) | 2 GiB | 1 |

- **Site volume:** 1 GiB by default. It holds `KEEP_RELEASES` builds; the demonstration site, with 12 people, takes about 3 MB per build. Check the real size with `du -sh /site/releases/*`.
- **Keys volume:** 100 MiB in Kubernetes; the two files are small.
- **Sources that are cloned** (`git-remote`, Gogs) are written to `/tmp`. In Compose `/tmp` is memory and counts against the limit of the synchronisation: raise `mem_limit` for large repositories.
- Change the limits in `docker-compose.yml`, in the manifests or in `web.resources`, `auth.resources` and `sync.resources` of the chart.

## Network policies

The policies are optional and disabled by default: they need a network plugin that enforces them, and the allowed destinations depend on your providers. The site accepts connections and opens none; the sign-in service accepts connections and reaches only name resolution and port 443; the synchronisation accepts none and can reach any destination.

- **Kubernetes:** `kubectl apply -f 80-networkpolicy.yaml`, after adding the ports of your providers if they are not 443.
- **Helm:** `--set networkPolicy.enabled=true`. `networkPolicy.authEgressPorts` sets the ports of the providers, and `networkPolicy.ingressFrom` restricts who can connect.

## The sign-in service

The sign-in service, its variables and its security measures are in [Sign-in service](page:reference/sign-in-service).
