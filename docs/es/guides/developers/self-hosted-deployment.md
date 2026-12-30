---
title: "Despliegue autoalojado"
summary: "Ejecute el sitio, el servicio de inicio de sesión y la sincronización programada en sus propios servidores con Docker Compose, Kubernetes o Helm."
order: 10
---


Una instancia autoalojada tiene tres partes:

| Parte | Qué hace | Imagen |
|---|---|---|
| Sitio | Sirve el Wrapped estático. | `nginxinc/nginx-unprivileged` |
| Servicio de autenticación | Intercambia el código de acceso por un token y entrega las claves personales. Opcional. | Se construye desde `auth/worker` |
| Sincronización | Lee las fuentes configuradas con una periodicidad, compila el sitio y lo publica. | Se construye con el destino `sync` del `Dockerfile` |

Las tres se ejecutan con un usuario sin privilegios, con el sistema de archivos de solo lectura, sin capacidades de Linux y sin secretos en la imagen. Los secretos llegan a los contenedores solo por variables de entorno o por archivos montados desde un almacén de secretos. Cree antes las credenciales (véase [Credenciales](page:guides/developers/credentials)) y escriba `config/wrapped.yml` (véase [Configuración](page:reference/configuration)).

Construya las imágenes desde un clon del repositorio y publíquelas en su registro:

```sh
docker build -f auth/worker/Dockerfile -t registry.example.org/git-wrapped-auth:1 .
docker build --target sync -t registry.example.org/git-wrapped-sync:1 .
```

## Docker Compose

La carpeta `deploy/compose` arranca las tres partes. El contenedor del sitio reenvía además al servicio de autenticación sus rutas (`/github/token`, `/key`, `/admin/…` y las demás), de modo que el sitio y el servicio comparten dirección y `proxy` es la dirección del propio sitio.

1. Copie `.env.example` en `.env` y complete `SITE_URL`, `GITHUB_CLIENT_ID`, `GITHUB_APP_ID` y, si procede, `GITHUB_APP_INSTALLATION_ID` y `GITLAB_HOSTS` (cada entrada como `host=client_id`). El inicio de sesión con otras [plataformas](page:reference/platforms) usa `GITEA_HOSTS`, `BITBUCKET_CLIENT_ID` (con el archivo secreto `bitbucket_client_secret`), `AZURE_CLIENT_ID` y `AZURE_TENANTS`. Las credenciales de otras fuentes se escriben en el mismo `.env`, con la forma `NOMBRE='valor'`, o como archivos en `secrets/sources/`; los secretos de cliente y las claves del servicio de inicio de sesión van solo en sus archivos, nunca en `.env`; la sincronización recibe ambos (Docker Compose 2.24 o posterior). Véase [Dónde guarda cada despliegue una credencial](page:guides/developers/credentials).
2. Cree todos los archivos indicados en `secrets/README.md` (secretos de cliente, cuentas, clave maestra, clave privada de la App, token de GitLab). Deje vacío el que no se aplique; `worker_accounts.json` contiene `{}` en una instancia pública. Ese mismo archivo explica los permisos que necesita cada uno en Linux.
3. Coloque su `wrapped.yml` en la carpeta indicada por `CONFIG_DIR`.
4. Inicie el conjunto:

   ```sh
   docker compose up -d --build
   ```

La sincronización compila el sitio al arrancar y después cada `SYNC_INTERVAL_SECONDS` (una semana por defecto). Cada compilación se escribe en su propia carpeta y se publica con un cambio atómico, de modo que los visitantes nunca ven un sitio a medias; si una compilación falla, se mantiene el sitio anterior. El sitio escucha en el puerto 8080 sin TLS: coloque delante un proxy inverso (Caddy, Traefik, nginx) con certificado. Añada `set_real_ip_from` para su dirección si queda fuera de los rangos privados que ya figuran en `nginx.conf`. Cada servicio tiene un límite de memoria y de procesador (véase [Dimensionamiento](#dimensionamiento)).

## Kubernetes

La carpeta `deploy/kubernetes` contiene manifiestos simples (espacio de nombres, configuración, almacenamiento, servicio de autenticación, sitio, sincronización programada e Ingress), validados con los esquemas de Kubernetes 1.30. Sustituya las imágenes, los nombres de host y los valores de ejemplo, cree los Secrets y aplique:

```sh
kubectl apply -f 00-namespace.yaml -f 10-config.yaml -f 30-storage.yaml
kubectl -n git-wrapped create secret generic wrapped-auth --from-literal=github-client-secret='...' --from-literal=accounts='{}'
kubectl -n git-wrapped create secret generic wrapped-sync --from-file=github-app-private-key=app.pem --from-literal=gitlab-token='...'
kubectl apply -f 40-auth.yaml -f 50-web.yaml -f 60-sync.yaml -f 70-ingress.yaml
kubectl -n git-wrapped create job --from=cronjob/wrapped-sync wrapped-sync-first
```

Indique en `GITHUB_APP_ID`, en `60-sync.yaml`, el identificador de su App; en el archivo está vacío. El sitio está vacío hasta que termina la primera sincronización. El espacio de nombres `git-wrapped` exige el nivel Pod Security `restricted` y todos los contenedores lo cumplen. Los volúmenes son `ReadWriteOnce`: el CronJob se programa en el mismo nodo que el sitio mediante afinidad de pods. Con una clase de almacenamiento `ReadWriteMany`, elimine esa afinidad.

Las credenciales de otras fuentes van en el Secret opcional `wrapped-credentials`, con una clave por variable:

```sh
kubectl -n git-wrapped create secret generic wrapped-credentials --from-literal=GITEA_TOKEN='...'
```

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
| `sync.credentialsSecret` | Secret opcional cuyas claves son variables de credenciales de las fuentes. Por defecto: `<release>-git-wrapped-credentials`. |
| `sync.enabled`, `sync.image.*`, `sync.schedule` | La sincronización y su programación cron (UTC). |
| `sync.activeDeadlineSeconds` | Tiempo máximo de cada sincronización, en segundos (21600: seis horas). Incluye las esperas a los límites de uso. |
| `sync.githubApp.id`, `sync.githubApp.installationId` | La GitHub App que lee la organización. |
| `sync.existingSecret` | Secret con las claves `github-app-private-key`, `gitlab-token` y, en instancias cifradas, `master-key`. |
| `sync.archive.enabled`, `sync.archive.size`, `sync.archive.existingClaim` | Volumen privado para el [archivo de años cerrados](page:guides/administrators/keep-the-years), montado en `/archive`. |
| `sync.keys.enabled`, `sync.keys.size`, `sync.keys.existingClaim` | Volumen privado para las claves personales de una instancia cifrada (véase [Instancias cifradas](#instancias-cifradas)). |
| `sync.analyticsExport` | Exportación a una base de datos tras cada compilación (véase [Exportación a base de datos](page:reference/analytics)). |
| `networkPolicy.enabled`, `networkPolicy.ingressFrom`, `networkPolicy.authEgressPorts` | Políticas de red (véase [Políticas de red](#políticas-de-red)). |
| `persistence.*` | Tamaño, clase de almacenamiento, modo de acceso o un claim existente para el volumen del sitio. |
| `ingress.*` | Clase, anotaciones, host y TLS. Las rutas del servicio de autenticación van a él y el resto al sitio. |

Ejecute `helm lint` y `helm template` con sus valores antes de instalar.


## Módulos

Las dos imágenes compilan [módulos](page:guides/developers/modules). En la imagen de línea de órdenes el directorio de trabajo es `/work`, de modo que las rutas de `modules` parten de la carpeta montada. La sincronización trabaja en la carpeta de `wrapped.yml` (`/config`): las rutas de `modules`, y los archivos que lee un módulo, parten de ella y deben quedar dentro. Con `modules: [./modules/talks]`, los archivos son:

```text
wrapped.yml
modules/talks/index.ts
data/talks.json
```

- **Docker Compose:** coloque esos archivos en la carpeta indicada en `CONFIG_DIR`.
- **Kubernetes:** guarde esos archivos en un segundo ConfigMap, `wrapped-files`. Las claves no admiten `/`, por lo que cada archivo recibe una clave corta:

  ```sh
  kubectl -n git-wrapped create configmap wrapped-files \
    --from-file=talks.ts=modules/talks/index.ts --from-file=talks.json=data/talks.json \
    --dry-run=client -o yaml | kubectl apply -f -
  ```

  En `60-sync.yaml`, sustituya el volumen `config` por uno que reúna los dos ConfigMap y dé a cada clave su ruta, y aplique de nuevo el archivo:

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

- **Helm:** indique cada archivo en el valor `files`, con su ruta relativa a `wrapped.yml`:

  ```sh
  --set-file "files.modules/talks/index\.ts=modules/talks/index.ts"
  ```

Un ConfigMap admite 1 MiB como máximo.

## Instancias cifradas

Con `encrypt: true`, la sincronización necesita una **clave maestra que no cambie nunca**. Sin ella no publica un sitio cifrado, porque todos los enlaces personales cambiarían en cada compilación. Cree la clave una sola vez y guarde una copia en un gestor de secretos:

```sh
node -p "require('crypto').randomBytes(32).toString('base64url')"
```

Cada compilación escribe `keys.json` (enlaces personales) y `worker-accounts.json` (cuentas del servicio de inicio de sesión) en un volumen privado que no montan ni el sitio ni el servicio de inicio de sesión. Después de la primera compilación, y cuando cambien las personas o las personas administradoras o una cuenta cambie de nombre de usuario, copie `worker-accounts.json` al servicio de inicio de sesión. El formato de ambos archivos y las dos formas de entregar las claves se describen en [Instancia cifrada](page:guides/developers/encrypted-instance).

### Con Docker Compose

1. Escriba la clave en `secrets/master_key`, deje `{}` en `secrets/worker_accounts.json` e inicie los servicios.
2. Cuando el registro de `sync` indique que el sitio está publicado, entregue las cuentas al servicio de inicio de sesión, desde la carpeta `deploy/compose`:

   ```sh
   docker compose run --rm --no-deps -T --entrypoint cat sync /keys/worker-accounts.json > secrets/worker_accounts.json
   docker compose up -d --force-recreate auth
   ```

3. Para enviar los enlaces personales, copie `keys.json`, envíe a cada persona la dirección del sitio seguida de `/` y de su `link`, y borre la copia:

   ```sh
   umask 077
   docker compose run --rm --no-deps -T --entrypoint cat sync /keys/keys.json > keys.json
   ```

### Con Kubernetes

1. Añada la clave al Secret de la sincronización con `--from-file=master-key=master-key` al crear `wrapped-sync`, y borre el archivo local.
2. Aplique los manifiestos y ejecute la primera sincronización como se describe en [Kubernetes](#kubernetes).
3. Copie las cuentas con el pod temporal de `keys-reader.yaml` (indique antes su imagen) y borre el pod:

   ```sh
   kubectl apply -f keys-reader.yaml
   kubectl -n git-wrapped wait --for=condition=Ready pod/wrapped-keys-reader
   kubectl -n git-wrapped exec wrapped-keys-reader -- cat /keys/worker-accounts.json > worker-accounts.json
   kubectl -n git-wrapped delete pod wrapped-keys-reader
   ```

4. Sustituya el Secret del servicio de inicio de sesión y reinícielo:

   ```sh
   kubectl -n git-wrapped create secret generic wrapped-auth --from-literal=github-client-secret='...' \
     --from-file=accounts=worker-accounts.json --dry-run=client -o yaml | kubectl apply -f -
   kubectl -n git-wrapped rollout restart deployment/wrapped-auth
   ```

Para enviar los enlaces personales, lea `/keys/keys.json` del mismo modo. Borre después las copias locales.

### Con Helm

1. Cree el Secret de `sync.existingSecret` con la clave `master-key`, y el de `auth.existingSecret` con `accounts` igual a `{}`.
2. Instale con `--set sync.keys.enabled=true`.
3. Siga los pasos 3 y 4 de [Con Kubernetes](#con-kubernetes) con su espacio de nombres. En `keys-reader.yaml`, ponga en `claimName` el valor `<publicación>-git-wrapped-keys` (solo el nombre de la publicación cuando ya contiene `git-wrapped`). El Deployment del servicio de inicio de sesión se llama `<publicación>-git-wrapped-auth`.

## Guardar desde la administración

Además de mostrar los datos, la administración de una instancia cifrada puede guardar sus cambios. Se necesita una persona administradora que inicie sesión con GitHub o GitLab. Está desactivado hasta que se elige dónde guardar:

| Lugar | Qué conserva | Cuándo usarlo |
|---|---|---|
| Una carpeta en un volumen | Los archivos vigentes y todas las revisiones anteriores. | Un solo servidor o un clúster con un volumen. |
| Una base de datos: PostgreSQL, MySQL, MariaDB o MongoDB | Una tabla o colección, `wrapped_settings`, en la que solo se añaden revisiones. | Ya dispone de una base de datos con copias de seguridad. |

Elija uno. Con dos configurados, el servicio de inicio de sesión no arranca.

En ambos casos, añada lo siguiente a `wrapped.yml`, para que las compilaciones usen lo guardado:

```yaml
settings: { dir: /settings }
```

La sincronización publica de nuevo el sitio después de cada cambio guardado: en Compose comprueba los ajustes cada minuto (`SETTINGS_POLL_SECONDS`) y con el chart de Helm cada cinco minutos. Además sigue publicando con su intervalo habitual. La primera vez, cuando aún no se ha guardado nada, escribe los primeros ajustes a partir de `wrapped.yml`.

### En un volumen

Con Docker Compose, defina `SETTINGS_DIR=/settings` en `.env` y arranque:

```sh
docker compose up -d --build
```

Con Helm, defina `settings.store=local`. Con los manifiestos sin chart, quite el comentario a las líneas marcadas como opcionales en `30-storage.yaml`, `40-auth.yaml` y `60-sync.yaml`.

La carpeta pertenece al usuario del servicio de inicio de sesión (65532) y a su grupo, al que se une la sincronización. Cambie los ajustes solo desde la administración: un archivo editado a mano se sustituye en el siguiente guardado.

### En una base de datos

Cree una base de datos vacía y un usuario para ella. La primera sincronización crea la tabla, por lo que necesita permiso para crearla; después el usuario solo necesita permiso para leer y añadir filas (`SELECT` e `INSERT`, o `find` e `insert`).

La dirección se escribe como `postgresql://usuario:contraseña@servidor:5432/base`, `mysql://…` (también para MariaDB), `mongodb://…` o `mongodb+srv://…`. La conexión se cifra y se verifica el certificado del servidor, excepto en la misma máquina o en los servidores indicados en `SETTINGS_DATABASE_PLAINTEXT_HOSTS`. Si el certificado está firmado por una autoridad propia, proporcione su archivo al servicio de autenticación y a la sincronización con `NODE_EXTRA_CA_CERTS`.

Con Docker Compose, escriba la dirección en `secrets/settings_database_url` y añada el segundo archivo:

```sh
docker compose -f docker-compose.yml -f settings-database.yml up -d --build
```

Con Helm, cree un Secret con la clave `database-url` (y, de forma opcional, `database-password`) y defina `settings.store=database` y `settings.existingSecret`. Con políticas de red, añada el puerto de la base de datos a `networkPolicy.authEgressPorts`.

## Variables de la sincronización

| Variable | Por defecto | Significado |
|---|---|---|
| `CONFIG` | `/config/wrapped.yml` | Archivo de configuración. Las rutas relativas parten de su carpeta. |
| `SITE_DIR` | `/site` | Volumen del sitio: `releases/` guarda las compilaciones y `current` apunta a la publicada. |
| `CACHE` | `/tmp/wrapped-dataset.json` | Datos recogidos por la última compilación. Debe quedar fuera de la carpeta del sitio. |
| `KEYS_OUT` | ninguno | Archivo para las claves personales de una instancia cifrada; `worker-accounts.json` se escribe junto a él. Debe quedar fuera de `SITE_DIR`. Compose, los manifiestos de Kubernetes y el chart (con `sync.keys.enabled`) usan `/keys/keys.json`. |
| `GW_DEPLOYMENT` | detectado | Despliegue que describe el área de administración: `compose`, `kubernetes`, `github-actions`, `gitlab-ci` o `manual`. Compose, los manifiestos y el chart lo definen. |
| `WRAPPED_MASTER_KEY_FILE` | ninguno | Archivo con la clave maestra de una instancia cifrada. También se admite `WRAPPED_MASTER_KEY`. |
| `SYNC_ONCE` | `0` | Con `1`, compila una vez y termina (CronJob). |
| `SYNC_INTERVAL_SECONDS` | `604800` | Tiempo entre compilaciones cuando el proceso sigue en marcha (Compose). |
| `SYNC_RETRY_SECONDS` | `600` | Espera tras una compilación fallida cuando el proceso sigue en marcha. |
| `KEEP_RELEASES` | `2` | Número de compilaciones que se conservan en `releases/`. |
| `SETTINGS_DIR` | ninguno | Carpeta de los [ajustes guardados](#guardar-desde-la-administración). Si está definida, el sitio se publica de nuevo cuando cambian. |
| `SETTINGS_DATABASE_URL` o `SETTINGS_DATABASE_URL_FILE` | ninguno | Base de datos de los ajustes guardados; se copian en `SETTINGS_DIR` (`/settings`) antes de cada compilación. |
| `SETTINGS_POLL_SECONDS` | `60` | Cada cuánto se comprueban los ajustes cuando el proceso sigue en marcha. |
| `SYNC_IF_DUE` | `0` | Con `SYNC_ONCE` y `SETTINGS_DIR`: compila solo si los ajustes han cambiado, ha pasado el intervalo o la última compilación falló. |
| `SYNC_TASK` | ninguno | Con `export`, solo copia los datos a la base de datos. |
| `ANALYTICS_EXPORT` | ninguno | Motor de base de datos al que copiar los datos tras publicar (véase [Exportación a base de datos](page:reference/analytics)). |

Las variables de las fuentes (`GITHUB_APP_ID`, tokens) figuran en [Línea de órdenes](page:reference/command-line). La sincronización lee además de un archivo cualquier variable de token, contraseña, clave de API, clave SSH o hosts conocidos cuando se indica con el sufijo `_FILE`. En Compose, defina `SYNC_INTERVAL_SECONDS`, `SYNC_RETRY_SECONDS` y `KEEP_RELEASES` en `.env`.

## Actualización

1. Lea el [registro de cambios](https://github.com/didactika/git-wrapped/blob/main/CHANGELOG.md) y guarde una [copia de seguridad](#copia-de-seguridad-y-restauración).
2. Actualice su clon del repositorio.
3. Aplique la nueva versión:
   - **Docker Compose:** `docker compose up -d --build` en `deploy/compose`. Después, `docker compose restart sync` para publicar de inmediato con la nueva versión.
   - **Kubernetes:** construya y publique las imágenes con una etiqueta nueva, indíquela en los manifiestos y aplíquelos, empezando por `30-storage.yaml`.
   - **Helm:** construya y publique las imágenes con una etiqueta nueva y ejecute `helm upgrade` con sus valores y las etiquetas nuevas.

Una instalación anterior al volumen privado de claves necesita además, en Compose, el archivo `secrets/master_key` (vacío en una instancia pública); en Kubernetes, el claim `wrapped-keys` de `30-storage.yaml`; en Helm, `sync.keys.enabled=true` en lugar de `sync.keysOut`, en las instancias cifradas.

## Vuelta atrás

- **Una compilación con datos erróneos.** Las compilaciones anteriores siguen en `releases/`. Con Docker Compose, detenga la sincronización y haga que `current` apunte a una anterior:

  ```sh
  docker compose stop sync
  docker compose run --rm --no-deps -T --entrypoint ls sync /site/releases
  docker compose run --rm --no-deps -T --entrypoint sh sync -c 'ln -sfn releases/<nombre> /site/current.tmp && mv -T /site/current.tmp /site/current'
  ```

  El siguiente arranque de `sync` compila y publica de nuevo, así que corrija antes la causa. En Kubernetes y Helm, suspenda el CronJob, corrija la causa y ejecute un trabajo nuevo.
- **Una versión nueva que no funciona.** Devuelva su clon a la versión anterior y construya de nuevo (Compose), indique las etiquetas de imagen anteriores y aplique (Kubernetes) o ejecute `helm rollback` (Helm).

La clave maestra no cambia al volver atrás, por lo que los enlaces personales siguen funcionando.

## Copia de seguridad y restauración

| Qué | Dónde | Necesario para restaurar |
|---|---|---|
| Configuración y secretos, incluida la clave maestra | Su carpeta `config`, `secrets/` o los Secrets del clúster | Sí. Sin la clave maestra cambian todos los enlaces personales. |
| Sitio | Volumen `site` (`wrapped-site` en Kubernetes) | No: la siguiente compilación lo crea de nuevo a partir de las fuentes. Guárdelo para conservar cifras de repositorios que puedan eliminarse. |
| Claves | Volumen `keys` (`wrapped-keys` en Kubernetes) | No: una compilación con la misma clave maestra y configuración escribe las mismas claves. |
| [Archivo de años cerrados](page:guides/administrators/keep-the-years), si está activado | Volumen `archive` (`wrapped-archive` en Kubernetes) | Sí, para los años cuyas fuentes ya no existen. |
| Ajustes guardados, si se usan | Volumen `settings`, o la base de datos que los guarda | Sí: lo guardado desde la administración solo está ahí. |
| Exportación a base de datos | Volumen `neo4j-data` (perfil `analytics`) | No: `git-wrapped export` lo llena de nuevo. |

Con Docker Compose los volúmenes se llaman `git-wrapped_<volumen>`. Para guardar uno y restaurarlo, con los servicios detenidos (`docker compose stop`):

```sh
docker run --rm -v git-wrapped_site:/volume:ro -v "$PWD:/backup" alpine tar -C /volume -czf /backup/site.tgz .
docker run --rm -v git-wrapped_site:/volume -v "$PWD:/backup" alpine tar -C /volume -xzf /backup/site.tgz
```

Una copia del volumen `keys` contiene todas las claves personales: cífrela y limite quién puede leerla. En Kubernetes use las instantáneas de volumen de su clase de almacenamiento.

## Dimensionamiento

| Servicio | Límite de memoria | Límite de procesador (Compose) |
|---|---|---|
| Sitio | 128 MiB | 0,5 |
| Servicio de autenticación | 128 MiB | 0,5 |
| Sincronización y exportación | 1 GiB | 1 |
| Neo4j (perfil `analytics`) | 2 GiB | 1 |

- **Volumen del sitio:** 1 GiB por defecto. Guarda `KEEP_RELEASES` compilaciones; el sitio de demostración, con 12 personas, ocupa unos 3 MB por compilación. Compruebe el tamaño real con `du -sh /site/releases/*`.
- **Volumen de claves:** 100 MiB en Kubernetes; los dos archivos son pequeños.
- **Las fuentes que se clonan** (`git-remote`, Gogs) se escriben en `/tmp`. En Compose, `/tmp` es memoria y cuenta para el límite de la sincronización: aumente `mem_limit` con repositorios grandes.
- Cambie los límites en `docker-compose.yml`, en los manifiestos o en `web.resources`, `auth.resources` y `sync.resources` del chart.

## Políticas de red

Las políticas son opcionales y están desactivadas por defecto: requieren un complemento de red que las aplique, y los destinos permitidos dependen de sus proveedores. El sitio admite conexiones y no abre ninguna; el servicio de autenticación admite conexiones y solo sale hacia la resolución de nombres y el puerto 443; la sincronización no admite ninguna y puede salir a cualquier destino.

- **Kubernetes:** `kubectl apply -f 80-networkpolicy.yaml`, después de añadir los puertos de sus proveedores si no son el 443.
- **Helm:** `--set networkPolicy.enabled=true`. `networkPolicy.authEgressPorts` fija los puertos de los proveedores y `networkPolicy.ingressFrom` limita quién puede conectarse.

## El servicio de inicio de sesión

El servicio de inicio de sesión, sus variables y sus medidas de seguridad están en [Servicio de inicio de sesión](page:reference/sign-in-service).
