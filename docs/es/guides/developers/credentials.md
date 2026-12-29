---
title: "Credenciales"
summary: "Cree la GitHub App, la aplicación de GitLab y los tokens que necesita git-wrapped, con el mínimo permiso para cada uno, y rótelos."
order: 20
---


git-wrapped no necesita nunca un token personal de acceso. Usa tres tipos de credenciales, cada una con el permiso mínimo que necesita:

| Finalidad | GitHub | GitLab |
|---|---|---|
| Leer la organización durante la compilación | Token de instalación de una GitHub App (válido una hora) | Token de acceso de grupo con fecha de caducidad |
| Iniciar sesión | La misma GitHub App (autorización de usuario) | Aplicación OAuth (PKCE, sin secreto) |
| Demostración pública o solo repositorios públicos | El `GITHUB_TOKEN` que proporciona Actions | Ninguna |

## Dónde guarda cada despliegue una credencial

Cada fuente lee su credencial de una variable de entorno, cuyo nombre es su `token_env` (cada [plataforma](page:reference/platforms) tiene uno por defecto). El archivo de configuración solo guarda el nombre. Toda variable puede entregarse también como archivo con el sufijo `_FILE`: el archivo tiene prioridad sobre la variable, un archivo vacío o inexistente cuenta como no entregado, y un archivo que existe y no puede leerse detiene la compilación con un error que nombra la variable.

| Despliegue | Dónde se escribe el valor |
|---|---|
| GitHub Actions | Un secreto del repositorio, asignado a la variable en `env` del paso de git-wrapped. GitHub no admite un secreto cuyo nombre empiece por `GITHUB_`: para `GITHUB_TOKEN`, cree `WRAPPED_GITHUB_TOKEN` y escriba `GITHUB_TOKEN: ${{ secrets.WRAPPED_GITHUB_TOKEN }}`. |
| GitLab CI | Una variable de CI/CD protegida y enmascarada con el mismo nombre. Para una clave o un `known_hosts` de varias líneas, una variable de tipo File con el sufijo `_FILE`. |
| Docker Compose | Una línea `NOMBRE='valor'` de `deploy/compose/.env` (las comillas simples conservan `$` y `#` tal como se escriben) o, si el valor contiene una comilla simple, un archivo en `deploy/compose/secrets/sources/` con la línea `NOMBRE_FILE=/run/credentials/<archivo>`. Se requiere Docker Compose 2.24 o posterior. |
| Kubernetes | Una clave del Secret `wrapped-credentials`, con el nombre de la variable. |
| Helm | Una clave del Secret `<release>-git-wrapped-credentials`, o del indicado en `sync.credentialsSecret`. |

Añadir una fuente no requiere modificar ninguna plantilla.

Con Docker Compose, la sincronización y la exportación reciben el `.env` entero. Los secretos de cliente y las claves del servicio de inicio de sesión se guardan solo en sus archivos de `deploy/compose/secrets/`, nunca en `.env`.

## Estado de las credenciales

La página **Selección de datos** del área de administración muestra, para cada fuente, el estado que encontró la última sincronización y los pasos propios del despliegue de la instancia.

| Estado | Significado |
|---|---|
| Presente | La credencial se entregó y la plataforma la aceptó. |
| Falta | La variable no tenía valor. |
| Rechazada | La plataforma no aceptó la credencial o no permitió leer con ella. |
| Caduca el | El token caduca en 14 días o menos. GitHub y GitLab informan de la fecha. |
| GitHub App | GitHub se lee con la App, también cuando GitHub Actions obtiene de ella el token. |
| Sin comprobar | Ninguna sincronización ha informado todavía sobre esta fuente. |

Los estados contienen nombres, estados y fechas, nunca un valor ni una parte de él. Una instancia sin cifrar los publica en `data/credentials.json`. Una instancia cifrada publica en `data/admin/` una copia para cada persona administradora que tiene un Wrapped, cifrada con la clave personal de esa persona. Cuando una sincronización autoalojada falla porque falta una credencial o se rechaza, los estados se actualizan en el sitio que sigue publicado; en una instancia cifrada esto requiere la clave maestra, y no se escribe nada cuando la clave maestra es lo que falta. En GitHub Actions y GitLab CI, una ejecución fallida se ve en el historial del flujo.

## GitHub App

Una sola App sirve para ambas finalidades. Créela en la organización propietaria de los repositorios.

1. Abra la organización, **Settings**, **Developer settings**, **GitHub Apps**, **New GitHub App**.
2. **GitHub App name**: por ejemplo `Wrapped`. **Homepage URL**: la dirección del sitio, por ejemplo `https://wrapped.example.org`.
3. **Callback URL**: la dirección del sitio con barra final, `https://wrapped.example.org/`. Deje sin marcar **Request user authorization (OAuth) during installation** y **Enable Device Flow**.
4. Mantenga marcada **Expire user authorization tokens**. El sitio conserva el token solo en la pestaña y no usa tokens de renovación.
5. **Webhook**: desmarque **Active**. La App no recibe eventos.
6. **Repository permissions**, todos en **Read-only**:

   | Permiso | Para qué |
   |---|---|
   | Contents | Commits y lenguajes. |
   | Pull requests | Pull requests y revisiones. |
   | Issues | Incidencias abiertas y cerradas. |
   | Metadata | Lo exige GitHub; se concede automáticamente. |

   Deje cualquier otro permiso, incluidos todos los de organización y de cuenta, en **No access**.
7. **Where can this GitHub App be installed?**: **Only on this account**. Pulse **Create GitHub App**.
8. En la página de la App, copie el **App ID** y el **Client ID**. Pulse **Generate a new client secret** y cópielo en ese momento. Pulse **Generate a private key**: se descarga un archivo `.pem`.
9. Pulse **Install App**, elija la organización y **All repositories** (o solo los repositorios que desee incluir). El número final de la dirección de la instalación (`.../settings/installations/12345678`) es el **identificador de instalación**.

Para qué sirve cada valor:

| Valor | Dónde se usa |
|---|---|
| Client ID | `auth.providers[].client_id` en `config/wrapped.yml` y `GITHUB_CLIENT_ID` del servicio de autenticación. Público. |
| Client secret | Solo `GITHUB_CLIENT_SECRET` del servicio de autenticación. Secreto. |
| App ID, identificador de instalación y clave privada | La sincronización. Secreta la clave privada. |

### Leer la organización en GitHub Actions

Guarde el Client ID como variable del repositorio (`WRAPPED_APP_CLIENT_ID`) y la clave privada como secreto (`WRAPPED_APP_PRIVATE_KEY`). La Action de git-wrapped crea un token de instalación de corta vida con `actions/create-github-app-token`, fijado a un commit concreto, y lo usa como `GITHUB_TOKEN`:

```yaml
- uses: actions/checkout@v4
- uses: didactika/git-wrapped@main
  with:
    app-client-id: ${{ vars.WRAPPED_APP_CLIENT_ID }}
    app-private-key: ${{ secrets.WRAPPED_APP_PRIVATE_KEY }}
```

El token se limita a lectura de contenidos, pull requests e incidencias, caduca en una hora como máximo y se revoca al terminar el trabajo. `app-owner` selecciona otra organización (por defecto, la propietaria del repositorio).

### Recolecciones largas

Una recolección puede durar más de una hora, sobre todo cuando espera a un límite de uso, y un token de instalación vale una hora. Cuando git-wrapped dispone de las credenciales de la App, como con las variables de más abajo, crea un token nuevo cinco minutos antes de que caduque el vigente, después de una espera larga y una vez si GitHub lo rechaza.

El token que la Action crea con `app-client-id` llega a git-wrapped ya hecho y no se puede renovar: una recolección que dure más termina con un error que lo indica. Para esos casos, entregue a la Action las credenciales de la App como variables de entorno en lugar de las entradas `app-client-id` y `app-private-key`:

```yaml
- uses: didactika/git-wrapped@main
  env:
    GITHUB_APP_ID: ${{ vars.WRAPPED_APP_CLIENT_ID }}
    GITHUB_APP_PRIVATE_KEY: ${{ secrets.WRAPPED_APP_PRIVATE_KEY }}
```

De esta forma la clave privada está disponible para todo el paso de la Action por lo que debe ser la de una App con permisos de lectura solamente. La organización se toma de `sources`, de modo que `app-owner` no se usa. Un trabajo de GitHub Actions dura seis horas como máximo.

### Leer la organización fuera de Actions

Las compilaciones con Docker, Docker Compose y Kubernetes leen la misma App desde variables de entorno:

| Variable | Significado |
|---|---|
| `GITHUB_APP_ID` | App ID. |
| `GITHUB_APP_PRIVATE_KEY_FILE` o `GITHUB_APP_PRIVATE_KEY` | Clave privada (se recomienda el archivo). |
| `GITHUB_APP_INSTALLATION_ID` | Opcional. Si se omite, se busca a partir del nombre de la organización en `sources`. |

git-wrapped crea el token solo con acceso de lectura a Contents, Pull requests, Issues y Metadata, con independencia de lo demás que la App tenga permitido. Contents es obligatorio: sin él, la compilación termina con un error que nombra el permiso. Sin Pull requests o sin Issues, la compilación continúa y escribe un aviso en su registro.

Si la variable indicada en `token_env` (`GITHUB_TOKEN` por defecto) está definida, tiene prioridad sobre la App.

### Rotación

- **Clave privada**: genere una segunda clave en la página de la App, actualice el secreto, ejecute la sincronización y elimine después la primera.
- **Client secret**: genere un segundo secreto, actualice `GITHUB_CLIENT_SECRET` en el servicio de autenticación y elimine después el primero.
- Los tokens de instalación y de usuario caducan por sí mismos y no requieren rotación. Cerrar la sesión en el sitio revoca además el token de usuario mediante el servicio de inicio de sesión.

## Demostración pública o repositorios públicos

Con `visibility: public` solo se leen repositorios públicos. En GitHub Actions basta el `GITHUB_TOKEN` que recibe todo flujo de trabajo:

```yaml
- uses: didactika/git-wrapped@main
  env: { GITHUB_TOKEN: "${{ secrets.GITHUB_TOKEN }}" }
```

## GitLab

### Inicio de sesión

1. Abra GitLab, **Preferences**, **Applications**, **Add new application**. Un grupo o un administrador pueden crearla para un grupo o para toda la instancia.
2. **Name**: `Wrapped`. **Redirect URI**: la dirección del sitio con barra final.
3. Desmarque **Confidential**: el navegador usa PKCE y no guarda ningún secreto.
4. En **Scopes** marque solo `read_user`.
5. Copie el **Application ID** en `auth.providers[].client_id`. Repita en cada instancia de GitLab, incluidas las autoalojadas.

### Leer los grupos

1. Abra el grupo, **Settings**, **Access tokens**, **Add new token**.
2. **Token name**: `wrapped`. **Expiration date**: el periodo más corto que esté dispuesto a rotar, nunca superior al que permita su instancia (365 días por defecto). Las versiones recientes de GitLab no aceptan un token sin caducidad.
3. **Role**: Reporter. **Scopes**: `read_api` y `read_repository`.
4. Copie el token en el secreto `GITLAB_TOKEN` (o en la variable indicada por `token_env` de la fuente). Se muestra una sola vez.

Un token de grupo lee el grupo y sus subgrupos. Para varios grupos de primer nivel cree un token para cada uno y dé a cada fuente su propio `token_env`.

### Rotación

GitLab avisa por correo a los propietarios del grupo antes de que un token caduque. Para rotarlo: cree el token nuevo, actualice el secreto, ejecute la sincronización y revoque el anterior. Con la API, `POST /groups/<id>/access_tokens/<id del token>/rotate` crea el sustituto y revoca el anterior en un solo paso. Anote la fecha de caducidad en el calendario del equipo.
