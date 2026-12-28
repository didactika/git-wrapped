# Despliegue autoalojado

Una instancia autoalojada tiene tres partes:

| Parte | Qué hace | Imagen |
|---|---|---|
| Sitio | Sirve el Wrapped estático. | `nginxinc/nginx-unprivileged` |
| Servicio de autenticación | Intercambia el código de GitHub por un token y entrega las claves personales. Opcional. | Se construye desde `auth/worker` |
| Sincronización | Lee GitHub y GitLab con una periodicidad, compila el sitio y lo publica. | Se construye con el destino `sync` del `Dockerfile` |

Las tres se ejecutan con un usuario sin privilegios, con el sistema de archivos de solo lectura, sin capacidades de Linux y sin secretos en la imagen. Los secretos llegan a los contenedores solo por variables de entorno o por archivos montados desde un almacén de secretos. Cree antes las credenciales (véase [Credenciales](credentials.md)) y escriba `config/wrapped.yml` (véase [Configuración](configuration.md)).

Construya las imágenes desde un clon del repositorio y publíquelas en su registro:

```sh
docker build -t registry.example.org/git-wrapped-auth:1 auth/worker
docker build --target sync -t registry.example.org/git-wrapped-sync:1 .
```

## Docker Compose

La carpeta `deploy/compose` arranca las tres partes. El contenedor del sitio reenvía además `/github/token` y `/key` al servicio de autenticación, de modo que el sitio y el servicio comparten dirección y `proxy` es la dirección del propio sitio.

1. Copie `.env.example` en `.env` y complete `SITE_URL`, `GITHUB_CLIENT_ID`, `GITHUB_APP_ID` y, si procede, `GITHUB_APP_INSTALLATION_ID` y `GITLAB_HOSTS`.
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
| `auth.enabled`, `auth.image.*`, `auth.githubClientId`, `auth.gitlabHosts`, `auth.allowedOrigins` | El servicio de autenticación. |
| `auth.rateLimitPerMinute`, `auth.trustedProxies` | Límite por dirección y número de proxies de confianza delante del servicio. |
| `auth.existingSecret` | Secret con las claves `github-client-secret` y `accounts`. |
| `sync.enabled`, `sync.image.*`, `sync.schedule` | La sincronización y su programación cron (UTC). |
| `sync.githubApp.id`, `sync.githubApp.installationId` | La GitHub App que lee la organización. |
| `sync.existingSecret` | Secret con las claves `github-app-private-key`, `gitlab-token` y, en instancias cifradas, `master-key`. |
| `persistence.*` | Tamaño, clase de almacenamiento, modo de acceso o un claim existente para el volumen del sitio. |
| `ingress.*` | Clase, anotaciones, host y TLS. `/github/token` y `/key` van al servicio y el resto al sitio. |

Ejecute `helm lint` y `helm template` con sus valores antes de instalar.

## El servicio de autenticación

El servicio es un único código que se ejecuta como Worker de Cloudflare (véase la carpeta `auth/worker`) o como contenedor; elija el que le convenga, el sitio solo necesita su dirección. No almacena nada y no registra tokens.

| Variable | Significado |
|---|---|
| `ALLOWED_ORIGINS` | Direcciones del sitio, separadas por comas. Obligatoria. Cualquier otro origen se rechaza. |
| `GITHUB_CLIENT_ID` | Client ID de la GitHub App. |
| `GITHUB_CLIENT_SECRET` o `GITHUB_CLIENT_SECRET_FILE` | Secreto de cliente de la GitHub App. |
| `GITLAB_HOSTS` | Instancias de GitLab para las que se entregan claves. |
| `ACCOUNTS` o `ACCOUNTS_FILE` | Contenido de `worker-accounts.json` (instancias cifradas). |
| `RATE_LIMIT_PER_MINUTE` | Peticiones POST por dirección y minuto (30 por defecto, `0` lo desactiva). |
| `TRUSTED_PROXIES` | Cuántos proxies delante del servicio añaden su dirección a `X-Forwarded-For` (0 por defecto). |
| `PORT`, `HOST` | Puerto de escucha (8080) y dirección (`0.0.0.0`). |

`GET /health` responde `{"ok":true}`; la imagen lo usa para su comprobación de salud.

## Instancias cifradas

Defina `KEYS_OUT` en la sincronización (una carpeta de un volumen distinto del volumen del sitio). Cada compilación escribe allí `keys.json` y `worker-accounts.json`. Copie `worker-accounts.json` en el secreto que lee el servicio de autenticación (`accounts` en Kubernetes) y reinicie el servicio. Use una `WRAPPED_MASTER_KEY` fija (secreto `master-key`) para que las claves no cambien en cada compilación.

## Medidas de seguridad

- **Orígenes**: solo las direcciones de `ALLOWED_ORIGINS` reciben cabeceras CORS; cualquier otro POST se rechaza con 403 antes de llegar a un proveedor. La `redirect_uri` del intercambio con GitHub debe pertenecer a una de ellas.
- **Flujo de inicio de sesión**: el sitio genera un `state` aleatorio y, con GitLab, un desafío PKCE en cada intento, y los comprueba al volver el proveedor. El servicio reenvía a GitHub el verificador PKCE cuando el sitio lo envía.
- **Límite de ritmo**: 30 peticiones POST por minuto y dirección por defecto; se responde con `429` y `Retry-After`. Añada el límite de su proxy o de Cloudflare como segunda capa.
- **Sin tokens en registros**: ningún token se escribe en registros, respuestas ni mensajes de error, y no se almacena nada.
- **Cabeceras**: toda respuesta lleva `Cache-Control: no-store`, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, una `Content-Security-Policy` que no permite nada, `X-Frame-Options: DENY` y `Strict-Transport-Security`. El servidor del sitio añade `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` y `Permissions-Policy`.
- **Secretos**: solo por el entorno o por archivos montados, nunca en una imagen, un valor del chart ni un ConfigMap.
- **Contenedores**: sin root, sistema de archivos raíz de solo lectura, sin capacidades, sin escalada de privilegios, sin token de cuenta de servicio, con límites de recursos y sondas.
