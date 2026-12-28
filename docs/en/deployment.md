# Self-hosted deployment

A self-hosted instance has three parts:

| Part | What it does | Image |
|---|---|---|
| Site | Serves the static Wrapped. | `nginxinc/nginx-unprivileged` |
| Sign-in service | Exchanges the GitHub code for a token and delivers personal keys. Optional. | Built from `auth/worker` |
| Synchronisation | Reads GitHub and GitLab on a schedule, builds the site and publishes it. | Built from the `sync` target of the `Dockerfile` |

All three run as an unprivileged user, with a read-only file system, no Linux capabilities and no secrets in the image. Secrets reach the containers only through environment variables or files mounted from a secret store. Create the credentials first (see [Credentials](credentials.md)) and write `config/wrapped.yml` (see [Configuration](configuration.md)).

Build the images from a clone of the repository and push them to your registry:

```sh
docker build -t registry.example.org/git-wrapped-auth:1 auth/worker
docker build --target sync -t registry.example.org/git-wrapped-sync:1 .
```

## Docker Compose

The `deploy/compose` folder starts the three parts. The site container also forwards `/github/token` and `/key` to the sign-in service, so the site and the service share one address and `proxy` is the address of the site itself.

1. Copy `.env.example` to `.env` and fill in `SITE_URL`, `GITHUB_CLIENT_ID`, `GITHUB_APP_ID` and, if needed, `GITHUB_APP_INSTALLATION_ID` and `GITLAB_HOSTS`.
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
| `auth.enabled`, `auth.image.*`, `auth.githubClientId`, `auth.gitlabHosts`, `auth.allowedOrigins` | The sign-in service. |
| `auth.rateLimitPerMinute`, `auth.trustedProxies` | Rate limit per address and number of trusted proxies in front of the service. |
| `auth.existingSecret` | Secret with the keys `github-client-secret` and `accounts`. |
| `sync.enabled`, `sync.image.*`, `sync.schedule` | The synchronisation and its cron schedule (UTC). |
| `sync.githubApp.id`, `sync.githubApp.installationId` | The GitHub App that reads the organization. |
| `sync.existingSecret` | Secret with the keys `github-app-private-key`, `gitlab-token` and, for encrypted instances, `master-key`. |
| `persistence.*` | Size, storage class, access mode or an existing claim for the site volume. |
| `ingress.*` | Class, annotations, host and TLS. `/github/token` and `/key` go to the service and everything else to the site. |

Run `helm lint` and `helm template` with your values before installing.

## The sign-in service

The service is a single piece of code that runs as a Cloudflare Worker (see the `auth/worker` folder) or as a container; choose the one that suits you, the site only needs its address. It stores nothing and does not log tokens.

| Variable | Meaning |
|---|---|
| `ALLOWED_ORIGINS` | Addresses of the site, separated by commas. Required. Any other origin is refused. |
| `GITHUB_CLIENT_ID` | Client ID of the GitHub App. |
| `GITHUB_CLIENT_SECRET` or `GITHUB_CLIENT_SECRET_FILE` | Client secret of the GitHub App. |
| `GITLAB_HOSTS` | GitLab instances for which keys are delivered. |
| `ACCOUNTS` or `ACCOUNTS_FILE` | Content of `worker-accounts.json` (encrypted instances). |
| `RATE_LIMIT_PER_MINUTE` | POST requests per address and minute (30 by default, `0` disables). |
| `TRUSTED_PROXIES` | How many proxies in front of the service add their address to `X-Forwarded-For` (0 by default). |
| `PORT`, `HOST` | Listening port (8080) and address (`0.0.0.0`). |

`GET /health` answers `{"ok":true}`; the image uses it for its health check.

## Encrypted instances

Set `KEYS_OUT` for the synchronisation (a folder on a volume that is not the site volume). Each build writes `keys.json` and `worker-accounts.json` there. Copy `worker-accounts.json` into the secret that the sign-in service reads (`accounts` in Kubernetes) and restart the service. Use a fixed `WRAPPED_MASTER_KEY` (secret `master-key`) so that the keys do not change on each build.

## Security measures

- **Origins**: only the addresses in `ALLOWED_ORIGINS` receive CORS headers; any other POST is refused with 403 before reaching a provider. The `redirect_uri` of the GitHub exchange must belong to one of them.
- **Sign-in flow**: the site generates a random `state` and, with GitLab, a PKCE challenge for each attempt, and checks them when the provider returns. The service forwards a PKCE verifier to GitHub when the site sends one.
- **Rate limit**: 30 POST requests per minute and address by default; answered with `429` and `Retry-After`. Add the limit of your proxy or of Cloudflare as a second layer.
- **No token in logs**: tokens are not written to any log, response or error message, and nothing is stored.
- **Headers**: every response carries `Cache-Control: no-store`, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, a `Content-Security-Policy` that allows nothing, `X-Frame-Options: DENY` and `Strict-Transport-Security`. The site server adds `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` and `Permissions-Policy`.
- **Secrets**: only through the environment or mounted files, never in an image, a chart value or a ConfigMap.
- **Containers**: non-root, read-only root file system, all capabilities dropped, no privilege escalation, no service account token, resource limits and probes.
