---
title: "Despliegue autoalojado"
summary: "Ejecute el sitio, el servicio de inicio de sesión y la sincronización programada en sus propios servidores con Docker Compose, Kubernetes o Helm."
order: 10
---


Una instancia autoalojada tiene tres partes:

| Parte | Qué hace | Imagen |
|---|---|---|
| Sitio | Sirve el Wrapped estático. | `nginxinc/nginx-unprivileged` |
| Servicio de autenticación | Intercambia el código de GitHub por un token y entrega las claves personales. Opcional. | Se construye desde `auth/worker` |
| Sincronización | Lee GitHub y GitLab con una periodicidad, compila el sitio y lo publica. | Se construye con el destino `sync` del `Dockerfile` |

Las tres se ejecutan con un usuario sin privilegios, con el sistema de archivos de solo lectura, sin capacidades de Linux y sin secretos en la imagen. Los secretos llegan a los contenedores solo por variables de entorno o por archivos montados desde un almacén de secretos. Cree antes las credenciales (véase [Credenciales](page:guides/developers/credentials)) y escriba `config/wrapped.yml` (véase [Configuración](page:reference/configuration)).

Construya las imágenes desde un clon del repositorio y publíquelas en su registro:

```sh
docker build -t registry.example.org/git-wrapped-auth:1 auth/worker
docker build --target sync -t registry.example.org/git-wrapped-sync:1 .
```

## Docker Compose

La carpeta `deploy/compose` arranca las tres partes. El contenedor del sitio reenvía además `/github/token` y `/key` al servicio de autenticación, de modo que el sitio y el servicio comparten dirección y `proxy` es la dirección del propio sitio.

1. Copie `.env.example` en `.env` y complete `SITE_URL`, `GITHUB_CLIENT_ID`, `GITHUB_APP_ID` y, si procede, `GITHUB_APP_INSTALLATION_ID` y `GITLAB_HOSTS` (cada entrada como `host=client_id`). El inicio de sesión con otras [plataformas](page:reference/platforms) usa `GITEA_HOSTS`, `BITBUCKET_CLIENT_ID` (con el archivo secreto `bitbucket_client_secret`), `AZURE_CLIENT_ID` y `AZURE_TENANTS`. Para otras fuentes, entregue las variables de sus tokens al servicio de sincronización.
2. Cree los archivos indicados en `secrets/README.md` (secreto de cliente, cuentas, clave privada de la App, token de GitLab). Deje vacío el que no se aplique; `worker_accounts.json` contiene `{}` en una instancia pública.
3. Coloque su `wrapped.yml` en la carpeta indicada por `CONFIG_DIR`.
4. Inicie el conjunto:

   ```sh
   docker compose up -d --build
   ```

La sincronización compila el sitio al arrancar y después cada `SYNC_INTERVAL_SECONDS` (una semana por defecto). Cada compilación se escribe en su propia carpeta y se publica con un cambio atómico, de modo que los visitantes nunca ven un sitio a medias; si una compilación falla, se mantiene el sitio anterior. El sitio escucha en el puerto 8080 sin TLS: coloque delante un proxy inverso (Caddy, Traefik, nginx) con certificado. Añada `set_real_ip_from` para su dirección si queda fuera de los rangos privados que ya figuran en `nginx.conf`.

## Kubernetes

La carpeta `deploy/kubernetes` contiene manifiestos simples (espacio de nombres, configuración, almacenamiento, servicio de autenticación, sitio, sincronización programada e Ingress), validados con los esquemas de Kubernetes 1.30. Sustituya las imágenes, los nombres de host y los valores de ejemplo, cree los Secrets y aplique:

```sh
kubectl apply -f 00-namespace.yaml -f 10-config.yaml -f 30-storage.yaml
kubectl -n git-wrapped create secret generic wrapped-auth --from-literal=github-client-secret='...' --from-file=accounts=worker-accounts.json
kubectl -n git-wrapped create secret generic wrapped-sync --from-file=github-app-private-key=app.pem --from-literal=gitlab-token='...'
kubectl apply -f 40-auth.yaml -f 50-web.yaml -f 60-sync.yaml -f 70-ingress.yaml
kubectl -n git-wrapped create job --from=cronjob/wrapped-sync wrapped-sync-first
```

El sitio está vacío hasta que termina la primera sincronización. El espacio de nombres `git-wrapped` exige el nivel Pod Security `restricted` y todos los contenedores lo cumplen. El volumen del sitio es `ReadWriteOnce`: el CronJob se programa en el mismo nodo que el sitio mediante afinidad de pods. Con una clase de almacenamiento `ReadWriteMany`, elimine esa afinidad.

## Helm

El chart de `deploy/helm/git-wrapped` genera los mismos recursos a partir de valores. No crea nunca Secrets: hace referencia a los existentes.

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

| Valor | Significado |
|---|---|
| `site.url` | Dirección pública del sitio. Obligatorio. Pasa a ser el único origen permitido. |
| `config` | Contenido de `config/wrapped.yml`. |
| `files` | Módulos y sus archivos, por ruta relativa a `wrapped.yml` (véase [Módulos](#módulos)). |
| `auth.enabled`, `auth.image.*`, `auth.githubClientId`, `auth.gitlabHosts`, `auth.allowedOrigins` | El servicio de autenticación. |
| `auth.rateLimitPerMinute`, `auth.trustedProxies` | Límite por dirección y número de proxies de confianza delante del servicio. |
| `auth.existingSecret` | Secret con las claves `github-client-secret`, `accounts` y, para Bitbucket Cloud, `bitbucket-client-secret`. |
| `sync.tokenFiles` | Variables de token de otras fuentes y la clave del Secret que contiene cada una, por ejemplo `GITEA_TOKEN: gitea-token`. |
| `sync.enabled`, `sync.image.*`, `sync.schedule` | La sincronización y su programación cron (UTC). |
| `sync.githubApp.id`, `sync.githubApp.installationId` | La GitHub App que lee la organización. |
| `sync.existingSecret` | Secret con las claves `github-app-private-key`, `gitlab-token` y, en instancias cifradas, `master-key`. |
| `persistence.*` | Tamaño, clase de almacenamiento, modo de acceso o un claim existente para el volumen del sitio. |
| `ingress.*` | Clase, anotaciones, host y TLS. `/github/token` y `/key` van al servicio y el resto al sitio. |

Ejecute `helm lint` y `helm template` con sus valores antes de instalar.


## Módulos

Las dos imágenes compilan [módulos](page:guides/developers/modules). En la imagen de línea de órdenes el directorio de trabajo es `/work`, de modo que las rutas de `modules` parten de la carpeta montada. La sincronización trabaja en la carpeta de `wrapped.yml` (`/config`): las rutas de `modules`, y los archivos que lee un módulo, parten de ella y deben quedar dentro. Con `modules: [./modules/talks]`, los archivos son:

```text
wrapped.yml
modules/talks/index.ts
data/talks.json
```

- **Docker Compose:** coloque esos archivos en la carpeta indicada en `CONFIG_DIR`.
- **Kubernetes:** añada cada archivo al ConfigMap `wrapped-config` con una clave sin `/` e indique su ruta en los `items` del volumen `config` de `60-sync.yaml`. La orden siguiente muestra el contenido que debe añadirse:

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

- **Helm:** indique cada archivo en el valor `files`, con su ruta relativa a `wrapped.yml`:

  ```sh
  --set-file "files.modules/talks/index\.ts=modules/talks/index.ts"
  ```

Un ConfigMap admite 1 MiB como máximo.

## El servicio de inicio de sesión y las instancias cifradas

El servicio de inicio de sesión, sus variables y sus medidas de seguridad están en [Servicio de inicio de sesión](page:reference/sign-in-service). Para una instancia con `encrypt: true`, siga [Instancia cifrada](page:guides/developers/encrypted-instance).
