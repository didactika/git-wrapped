---
title: "Almacén de ajustes"
summary: "Elija dónde guarda la administración (un repositorio privado, una carpeta o una base de datos) y prepare la compilación que lo lee."
order: 40
---

El almacén de ajustes conserva lo que guardan las personas administradoras: `settings.yml` y, cuando hay reglas, `rules.yml`. Lo escribe el servicio de inicio de sesión, y cada compilación lo lee por encima de `config/wrapped.yml`, que sigue siendo la base. Puede estar en uno de tres lugares:

| Lugar | Servicio de inicio de sesión | Historial |
|---|---|---|
| Un repositorio privado de GitHub, en su carpeta `config` | Worker de Cloudflare o contenedor | Un commit por cada guardado. |
| Una carpeta de un volumen (`SETTINGS_DIR`) | Solo contenedor | Una revisión numerada por cada guardado. |
| Una base de datos: PostgreSQL, MySQL, MariaDB o MongoDB (`SETTINGS_DATABASE_URL`) | Solo contenedor | Una revisión numerada por cada guardado, añadida a `wrapped_settings`. |

Configure solo uno. Con dos configurados, el contenedor no arranca. Para una carpeta o una base de datos, siga [Guardar desde la administración](page:guides/developers/self-hosted-deployment#guardar-desde-la-administración) en la guía de despliegue en infraestructura propia; los pasos siguientes preparan un repositorio.

La administración guarda por sí sola cuando la configuración tiene `settings`, los datos están cifrados (`encrypt: true`) y `auth.key_proxy` indica el servicio de inicio de sesión. Pueden guardar las personas administradoras que inician sesión con GitHub o GitLab.

## Un repositorio

### 1. Crear el almacén

Cree un repositorio privado y después escriba los primeros ajustes a partir de la configuración y confírmelos en su carpeta `config`:

```sh
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped settings export --config config/wrapped.yml --dir settings-repository/config
```

El comando no sobrescribe unos ajustes existentes, y las direcciones de correo permanecen en el archivo de configuración.

### 2. Permitir que escriba el servicio de inicio de sesión

Cree una GitHub App con los permisos de repositorio **Contents: read and write** y **Metadata: read**, e instálela solo en el repositorio de ajustes. Entregue al servicio de inicio de sesión (véase [Servicio de inicio de sesión](page:reference/sign-in-service)):

| Variable | Valor |
|---|---|
| `SETTINGS_REPOSITORY` | `propietario/nombre` del repositorio de ajustes |
| `SETTINGS_APP_ID` | Identificador de la App |
| `SETTINGS_APP_KEY` | Su clave privada (PEM), guardada como secreto |

### 3. Hacer que la compilación lo lea

Añada a `config/wrapped.yml` la carpeta donde la compilación encuentra el almacén, relativa a ese archivo:

```yaml
settings:
  dir: ../settings/config
```

En GitHub Actions, añada una clave de despliegue de solo lectura al repositorio de ajustes, guarde su parte privada en el secreto `SETTINGS_DEPLOY_KEY` del repositorio del sitio y extraiga el almacén antes de compilar, como en [`deploy/github/settings-repository/build-step.yml`](https://github.com/didactika/git-wrapped/blob/main/deploy/github/settings-repository/build-step.yml). Una compilación que no encuentra los ajustes se detiene: nunca se publica en su lugar el archivo de configuración solo.

### 4. Publicar tras cada guardado

Copie [`deploy/github/settings-repository/publish.yml`](https://github.com/didactika/git-wrapped/blob/main/deploy/github/settings-repository/publish.yml) como `.github/workflows/publish.yml` del repositorio de ajustes. Inicia la publicación del sitio. Usa una segunda GitHub App con **Actions: read and write** y nada más, instalada solo en el repositorio del sitio, y necesita:

| En el repositorio de ajustes | Valor |
|---|---|
| Variable `BUILD_REPOSITORY` | `propietario/nombre` del repositorio del sitio |
| Variable `BUILD_WORKFLOW` | Archivo de su publicación, por ejemplo `wrapped.yml` |
| Variable `PUBLISH_APP_ID` | Identificador de la segunda App |
| Secreto `PUBLISH_APP_KEY` | Su clave privada |

## Llevar a una compilación los ajustes de una base de datos

La sincronización en infraestructura propia ejecuta `settings pull` antes de cada compilación. Para una compilación que se ejecuta en otro lugar, ejecútelo antes, con la dirección de la base de datos en `SETTINGS_DATABASE_URL`:

```sh
docker run --rm --user "$(id -u):$(id -g)" -e SETTINGS_DATABASE_URL -v "$PWD:/work" git-wrapped settings pull --dir settings --config config/wrapped.yml
```

Escribe la revisión más reciente en la carpeta, que `settings.dir` indica en relación con `config/wrapped.yml`, aquí `../settings`. Con `--config`, y solo cuando la base de datos aún no contiene nada, escribe allí los primeros ajustes a partir de la configuración.

## Volver a un solo archivo

Este comando escribe los ajustes guardados de nuevo en la configuración y elimina de ella `settings`. `--from` es la carpeta que contiene `settings.yml`; con una base de datos, lleve antes los ajustes a una carpeta.

```sh
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped settings import --config config/wrapped.yml --from settings/config
```
