---
title: "Self-hosted deployment"
summary: "Run the site, the sign-in service and the scheduled synchronisation on your own servers with Docker Compose, Kubernetes or Helm."
order: 10
---


A self-hosted instance has three parts:

| Part | What it does | Image |
|---|---|---|
| Site | Serves the static Wrapped. | `nginxinc/nginx-unprivileged` |
| Sign-in service | Exchanges the GitHub code for a token and delivers personal keys. Optional. | Built from `auth/worker` |
| Synchronisation | Reads GitHub and GitLab on a schedule, builds the site and publishes it. | Built from the `sync` target of the `Dockerfile` |

All three run as an unprivileged user, with a read-only file system, no Linux capabilities and no secrets in the image. Secrets reach the containers only through environment variables or files mounted from a secret store. Create the credentials first (see [Credentials](page:guides/developers/credentials)) and write `config/wrapped.yml` (see [Configuration](page:reference/configuration)).

Build the images from a clone of the repository and push them to your registry:

```sh
docker build -t registry.example.org/git-wrapped-auth:1 auth/worker
docker build --target sync -t registry.example.org/git-wrapped-sync:1 .
```

## Docker Compose

The `deploy/compose` folder starts the three parts. The site container also forwards `/github/token` and `/key` to the sign-in service, so the site and the service share one address and `proxy` is the address of the site itself.

1. Copy `.env.example` to `.env` and fill in `SITE_URL`, `GITHUB_CLIENT_ID`, `GITHUB_APP_ID` and, if needed, `GITHUB_APP_INSTALLATION_ID` and `GITLAB_HOSTS` (each entry as `host=client_id`). Sign-in with other [platforms](page:reference/platforms) uses `GITEA_HOSTS`, `BITBUCKET_CLIENT_ID` (with the secret file `bitbucket_client_secret`), `AZURE_CLIENT_ID` and `AZURE_TENANTS`. For other sources, pass the token variables to the synchronisation service.
2. Create the files listed in `secrets/README.md` (client secret, accounts, App private key, GitLab token). Leave a file empty when it does not apply; `worker_accounts.json` contains `{}` on a public instance.
3. Put your `wrapped.yml` in the folder named by `CONFIG_DIR`.
4. Start it:

   ```sh
   docker compose up -d --build
   ```

The synchronisation builds the site at start and then every `SYNC_INTERVAL_SECONDS` (one week by default). Each build is written to its own folder and published by an atomic switch, so visitors never see a half-built site; if a build fails, the previous site stays. The site listens on port 8080 without TLS: place a reverse proxy (Caddy, Traefik, nginx) with a certificate in front of it. Add `set_real_ip_from` for its address if it is outside the private ranges already listed in `nginx.conf`.

## Kubernetes

The `deploy/kubernetes` folder holds plain manifests (namespace, configuration, storage, sign-in service, site, scheduled synchronisation and Ingress), validated against the Kubernetes 1.30 schemas. Replace the images, the host names and the example values, create the Secrets and apply:

```sh
kubectl apply -f 00-namespace.yaml -f 10-config.yaml -f 30-storage.yaml
kubectl -n git-wrapped create secret generic wrapped-auth --from-literal=github-client-secret='...' --from-file=accounts=worker-accounts.json
kubectl -n git-wrapped create secret generic wrapped-sync --from-file=github-app-private-key=app.pem --from-literal=gitlab-token='...'
kubectl apply -f 40-auth.yaml -f 50-web.yaml -f 60-sync.yaml -f 70-ingress.yaml
kubectl -n git-wrapped create job --from=cronjob/wrapped-sync wrapped-sync-first
```

The site is empty until the first synchronisation finishes. The `git-wrapped` namespace enforces the `restricted` Pod Security level, and every container satisfies it. The site volume is `ReadWriteOnce`: the CronJob is scheduled on the same node as the site through pod affinity. With a `ReadWriteMany` storage class, remove that affinity.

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
| `sync.enabled`, `sync.image.*`, `sync.schedule` | The synchronisation and its cron schedule (UTC). |
| `sync.githubApp.id`, `sync.githubApp.installationId` | The GitHub App that reads the organization. |
| `sync.existingSecret` | Secret with the keys `github-app-private-key`, `gitlab-token` and, for encrypted instances, `master-key`. |
| `persistence.*` | Size, storage class, access mode or an existing claim for the site volume. |
| `ingress.*` | Class, annotations, host and TLS. `/github/token` and `/key` go to the service and everything else to the site. |

Run `helm lint` and `helm template` with your values before installing.


## Modules

Both images compile [modules](page:guides/developers/modules). In the command line image the working directory is `/work`, so the paths in `modules` start at the mounted folder. The synchronisation works in the folder of `wrapped.yml` (`/config`): paths in `modules`, and the files that a module reads, start there and must stay inside it. With `modules: [./modules/talks]`, the files are:

```text
wrapped.yml
modules/talks/index.ts
data/talks.json
```

- **Docker Compose:** place those files in the folder named by `CONFIG_DIR`.
- **Kubernetes:** add each file to the `wrapped-config` ConfigMap under a key without `/`, and give its path in the `items` of the `config` volume in `60-sync.yaml`:

  ```sh
  kubectl -n git-wrapped create configmap wrapped-files --from-file=talks.ts=modules/talks/index.ts --dry-run=client -o yaml
  ```

  ```yaml
  - name: config
    configMap:
      name: wrapped-config
      items:
        - { key: wrapped.yml, path: wrapped.yml }
        - { key: talks.ts, path: modules/talks/index.ts }
  ```

- **Helm:** give each file in the `files` value, by its path relative to `wrapped.yml`:

  ```sh
  --set-file "files.modules/talks/index\.ts=modules/talks/index.ts"
  ```

A ConfigMap holds 1 MiB at most.

## The sign-in service and encrypted instances

The sign-in service, its variables and its security measures are in [Sign-in service](page:reference/sign-in-service). For an instance with `encrypt: true` follow [Encrypted instance](page:guides/developers/encrypted-instance).
