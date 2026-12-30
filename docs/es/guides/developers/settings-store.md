---
title: "Almacén de ajustes"
summary: "Prepare el repositorio privado donde guarda la administración, las GitHub Apps que escriben en él y publican, y la compilación que lo lee."
order: 40
---

El almacén de ajustes es un repositorio privado de GitHub que contiene `config/settings.yml` y, cuando hay reglas, `config/rules.yml`. El servicio de inicio de sesión escribe allí lo que guardan las personas administradoras, y cada compilación lo lee por encima de `config/wrapped.yml`, que sigue siendo la base. Cada guardado es un commit, que forma el historial que muestra la administración.

La administración guarda por sí sola cuando la configuración tiene `settings`, los datos están cifrados (`encrypt: true`) y `auth.key_proxy` indica el servicio de inicio de sesión. Pueden guardar las personas administradoras que inician sesión con GitHub o GitLab.

## 1. Crear el almacén

Cree un repositorio privado y después escriba los primeros ajustes a partir de la configuración y confírmelos en su carpeta `config`:

```sh
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped settings export --config config/wrapped.yml --dir settings-repository/config
```

El comando no sobrescribe unos ajustes existentes, y las direcciones de correo permanecen en el archivo de configuración.

## 2. Permitir que escriba el servicio de inicio de sesión

Cree una GitHub App con los permisos de repositorio **Contents: read and write** y **Metadata: read**, e instálela solo en el repositorio de ajustes. Entregue al servicio de inicio de sesión (véase [Servicio de inicio de sesión](page:reference/sign-in-service)):

| Variable | Valor |
|---|---|
| `SETTINGS_REPOSITORY` | `propietario/nombre` del repositorio de ajustes |
| `SETTINGS_APP_ID` | Identificador de la App |
| `SETTINGS_APP_KEY` | Su clave privada (PEM), guardada como secreto |

## 3. Hacer que la compilación lo lea

Añada a `config/wrapped.yml` la carpeta donde la compilación encuentra el almacén, relativa a ese archivo:

```yaml
settings:
  dir: ../settings/config
```

En GitHub Actions, añada una clave de despliegue de solo lectura al repositorio de ajustes, guarde su parte privada en el secreto `SETTINGS_DEPLOY_KEY` del repositorio del sitio y extraiga el almacén antes de compilar, como en [`deploy/github/settings-repository/build-step.yml`](https://github.com/didactika/git-wrapped/blob/main/deploy/github/settings-repository/build-step.yml). Una compilación que no encuentra los ajustes se detiene: nunca se publica en su lugar el archivo de configuración solo.

## 4. Publicar tras cada guardado

Copie [`deploy/github/settings-repository/publish.yml`](https://github.com/didactika/git-wrapped/blob/main/deploy/github/settings-repository/publish.yml) como `.github/workflows/publish.yml` del repositorio de ajustes. Inicia la publicación del sitio. Usa una segunda GitHub App con **Actions: read and write** y nada más, instalada solo en el repositorio del sitio, y necesita:

| En el repositorio de ajustes | Valor |
|---|---|
| Variable `BUILD_REPOSITORY` | `propietario/nombre` del repositorio del sitio |
| Variable `BUILD_WORKFLOW` | Archivo de su publicación, por ejemplo `wrapped.yml` |
| Variable `PUBLISH_APP_ID` | Identificador de la segunda App |
| Secreto `PUBLISH_APP_KEY` | Su clave privada |

## Volver a un solo archivo

Este comando escribe los ajustes guardados de nuevo en la configuración y elimina de ella `settings`:

```sh
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped settings import --config config/wrapped.yml --from settings/config
```
