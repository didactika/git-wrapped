# Worker de inicio de sesión

Este servicio permite que una persona inicie sesión con GitHub o GitLab en un sitio de git-wrapped. Hace dos tareas y no guarda nada:

| Ruta | Para qué sirve |
|---|---|
| `POST /github/token` | Intercambia el código de OAuth de GitHub por un token. GitHub exige el secreto de la aplicación, que no puede estar en el navegador. |
| `POST /key` | En una instancia cifrada, entrega a cada persona su archivo y su clave personal después de comprobar quién es. Con GitHub solo acepta tokens emitidos a la GitHub App configurada (se comprueban con su client ID y su secreto) y rechaza los demás con `401`. |
| `POST /oauth/token` | Canjea el código de Gitea, Forgejo y Codeberg (PKCE, solo en los servidores de `GITEA_HOSTS`) o de Bitbucket Cloud (`BITBUCKET_CLIENT_ID` y `BITBUCKET_CLIENT_SECRET`). Para entregar claves de Azure DevOps, `/key` exige `AZURE_CLIENT_ID` y `AZURE_TENANTS` (GUID) e identifica a la persona por `tid` y `oid`; las de GitLab y Gitea exigen escribir el servidor como `host=client_id`. |
| `POST /github/revoke` | Revoca un token de la GitHub App al cerrar la sesión. Solo revoca los emitidos a ella. |
| `GET /health` | Devuelve `{"ok":true}`. |

GitLab no necesita este Worker para iniciar sesión: usa PKCE, sin secreto.

La misma lógica se ejecuta de dos maneras: como Worker de Cloudflare (esta guía) o como contenedor Docker pequeño, sin shell, con usuario sin privilegios y comprobación de salud (véase el último apartado y la guía de despliegue: <https://github.com/didactika/git-wrapped/blob/main/docs/es/guides/developers/self-hosted-deployment.md>).

Todas las respuestas son JSON. Los errores tienen la forma `{"error": "..."}`. El servicio solo responde a los orígenes de `ALLOWED_ORIGINS`, limita las peticiones POST por dirección (`RATE_LIMIT_PER_MINUTE`, 30 por defecto; `429` con `Retry-After`), añade cabeceras de seguridad, no registra tokens y no usa ningún almacenamiento. El sitio usa PKCE con GitHub y `POST /github/token` reenvía el `code_verifier`.

## Qué necesita

- Docker. No se instala nada más en el equipo: Node y Wrangler se ejecutan dentro de un contenedor.
- Una cuenta gratuita de Cloudflare.
- Permiso para crear una GitHub App en la organización y, si hay GitLab, una aplicación OAuth en la instancia.

Los comandos de esta guía se ejecutan en la carpeta `auth/worker` del repositorio. En PowerShell, `${PWD}` es la carpeta actual; en Bash, use `"$PWD"`.

## 1. Crear la GitHub App

Una sola GitHub App sirve para iniciar sesión y para que la sincronización lea la organización sin tokens personales. Los pasos, los permisos mínimos (solo lectura de Contents, Pull requests e Issues) y la rotación están en la guía de credenciales: <https://github.com/didactika/git-wrapped/blob/main/docs/es/guides/developers/credentials.md>.

Para este servicio necesita dos valores de la App:

- El **Client ID** (variable pública `GITHUB_CLIENT_ID`).
- Un **client secret** (secreto `GITHUB_CLIENT_SECRET`, se guarda en el paso 6).

La **Callback URL** de la App debe ser la dirección del sitio con barra final, por ejemplo `https://wrapped.example.org/`.

## 2. Crear la aplicación de GitLab (opcional)

Repita estos pasos en cada instancia de GitLab.

1. Abra GitLab, **Preferences**, **Applications**, **Add new application** (también puede crearla en un grupo o, como administrador, en toda la instancia).
2. **Name**: por ejemplo `Wrapped`.
3. **Redirect URI**: la dirección del sitio, `https://wrapped.example.org/`.
4. Desactive **Confidential**. La aplicación usa PKCE y no tiene secreto.
5. En **Scopes**, marque solo `read_user`.
6. Pulse **Save application** y copie el **Application ID**. No necesita el secreto.

## 3. Crear el token de Cloudflare

1. Inicie sesión en <https://dash.cloudflare.com>.
2. Abra **My Profile**, **API Tokens**, **Create Token**.
3. En la plantilla **Edit Cloudflare Workers**, pulse **Use template**.
4. En **Account Resources** elija su cuenta y en **Zone Resources** elija **All zones** (o la zona de su dominio, si va a usar uno propio).
5. Pulse **Continue to summary**, **Create Token** y copie el token: no se vuelve a mostrar.
6. La primera vez, abra **Workers & Pages** en el panel y elija un nombre de subdominio `workers.dev` si Cloudflare se lo pide.

Guarde el token en su gestor de contraseñas. No lo escriba en ningún archivo del repositorio.

## 4. Ajustar `wrangler.toml`

Edite la sección `[vars]`:

| Variable | Valor |
|---|---|
| `ALLOWED_ORIGINS` | Dirección del sitio sin barra final. Varias, separadas por comas (por ejemplo la del sitio y la de pruebas). |
| `GITHUB_CLIENT_ID` | El Client ID del paso 1. |
| `GITLAB_HOSTS` | Instancias de GitLab permitidas, separadas por comas, como `host=client_id`, por ejemplo `gitlab.example.com=abc123`. Solo hace falta en instancias cifradas. Sin el identificador de cliente no se entregan claves. |

## 5. Desplegar

Con PowerShell:

```powershell
$env:CLOUDFLARE_API_TOKEN = '<token del paso 3>'
docker run --rm -it -v "${PWD}:/w" -w /w -e CLOUDFLARE_API_TOKEN node:22-bookworm npx wrangler deploy
```

Con Bash:

```sh
export CLOUDFLARE_API_TOKEN='<token del paso 3>'
docker run --rm -it -v "$PWD:/w" -w /w -e CLOUDFLARE_API_TOKEN node:22-bookworm npx wrangler deploy
```

Si su token da acceso a varias cuentas de Cloudflare, añada `-e CLOUDFLARE_ACCOUNT_ID=<id de la cuenta>`.

El resultado indica la dirección del Worker, por ejemplo `https://wrapped-auth.example.workers.dev`. Es el valor de `proxy` y de `key_proxy` en la configuración.

## 6. Guardar los secretos

El secreto de GitHub (se pide por teclado, no queda en el historial del terminal):

```powershell
docker run --rm -it -v "${PWD}:/w" -w /w -e CLOUDFLARE_API_TOKEN node:22-bookworm npx wrangler secret put GITHUB_CLIENT_SECRET
```

Solo en instancias cifradas: las cuentas con sus claves. El archivo `worker-accounts.json` lo escribe `git-wrapped build` junto al archivo de `--keys-out` (por ejemplo `.wrapped/worker-accounts.json`). Móntelo en el contenedor y páselo por entrada estándar:

```powershell
docker run --rm -v "${PWD}:/w" -v "<carpeta de keys-out>:/keys:ro" -w /w -e CLOUDFLARE_API_TOKEN node:22-bookworm sh -c "npx wrangler secret put ACCOUNTS < /keys/worker-accounts.json"
```

Repita este último comando cada vez que se genere de nuevo el sitio con una clave maestra distinta o con personas nuevas. Con una `WRAPPED_MASTER_KEY` fija, las claves no cambian. Nunca publique `worker-accounts.json` ni `keys.json`.

## 7. Configurar la instancia

En `config/wrapped.yml`:

```yaml
auth:
  providers:
    - { type: github, client_id: Iv23xxxx, proxy: https://wrapped-auth.example.workers.dev }
    - { type: gitlab, host: gitlab.example.com, client_id: abc }
  key_proxy: https://wrapped-auth.example.workers.dev   # solo en instancias cifradas
admins: [login-de-github, login-de-gitlab]
```

Todo lo que contiene este bloque es público. Los secretos solo existen en Cloudflare.

## 8. Comprobar el funcionamiento

Sustituya las direcciones por las suyas.

```sh
# Estado
curl https://wrapped-auth.example.workers.dev/health
# {"ok":true}

# Un origen no permitido se rechaza
curl -i -X POST https://wrapped-auth.example.workers.dev/key -H "Origin: https://otro.example" -H "Content-Type: application/json" -d "{\"provider\":\"github\"}"
# HTTP/2 403   {"error":"origin_not_allowed"}

# Petición previa de un origen permitido
curl -i -X OPTIONS https://wrapped-auth.example.workers.dev/key -H "Origin: https://wrapped.example.org"
# HTTP/2 204   access-control-allow-origin: https://wrapped.example.org

# Clave de una persona. El token debe haberlo emitido su GitHub App (el que obtiene el sitio al iniciar sesión, `ghu_...`); un token personal o de otra aplicación recibe 401 invalid_token
curl -i -X POST https://wrapped-auth.example.workers.dev/key -H "Origin: https://wrapped.example.org" -H "Authorization: Bearer <token>" -H "Content-Type: application/json" -d "{\"provider\":\"github\"}"
# 200 {"file":"...","key":"...","admin":false}   |   404 {"error":"not_found"} si la cuenta no está en ACCOUNTS   |   401 {"error":"invalid_token"} si el token no es de la App
```

Códigos de error: `400` petición no válida o instancia no permitida; `429` demasiadas peticiones; `401` falta el token o el proveedor lo rechaza; `403` origen no permitido; `404` la cuenta no tiene Wrapped; `501` falta un secreto; `502` el proveedor no responde.

## Qué comprueba el Worker

- Solo atiende a los orígenes de `ALLOWED_ORIGINS`, y la `redirect_uri` de GitHub debe pertenecer a uno de ellos.
- En `/key`, el token se verifica con la API del proveedor (`https://api.github.com/user` o `https://<instancia>/api/v4/user`) y solo se aceptan las instancias de `GITLAB_HOSTS`. En GitLab, además, `https://<instancia>/oauth/token/info` debe indicar que el token se emitió a la aplicación configurada; un token personal se rechaza. La respuesta contiene únicamente la entrada de esa cuenta.
- El token identifica a su dueño y solo da acceso a la clave de esa persona. Debe haberse emitido a la aplicación configurada.
- En GitHub, GitLab, Gitea, Forgejo y Codeberg, además del nombre de usuario debe coincidir el identificador numérico (`id`) de la cuenta: un nombre que ha pasado a otra persona no entrega nada.
- No se guardan tokens ni se escriben en registros.

## Ejecutarlo como contenedor

El mismo servicio se ejecuta en cualquier sitio con Docker:

```sh
docker build -t git-wrapped-auth .
docker run -d --name wrapped-auth -p 8080:8080 --read-only --cap-drop ALL --security-opt no-new-privileges \n  -e ALLOWED_ORIGINS=https://wrapped.example.org -e GITHUB_CLIENT_ID=Iv23xxxx \n  -e GITHUB_CLIENT_SECRET_FILE=/run/secrets/gh -e ACCOUNTS_FILE=/run/secrets/accounts \n  -v /ruta/secretos/gh:/run/secrets/gh:ro -v /ruta/secretos/accounts.json:/run/secrets/accounts:ro git-wrapped-auth
```

Las variables son las de `wrangler.toml` más `GITHUB_CLIENT_SECRET` y `ACCOUNTS` (o sus variantes `_FILE`), `TRUSTED_PROXIES` (cuántos proxies delante añaden su dirección a `X-Forwarded-For`), `PORT` y `HOST`. Deje un proxy con TLS delante. Para Docker Compose, Kubernetes y Helm, véase la guía de despliegue.

## Desarrollo

Las pruebas usan `fetch` simulado y se ejecutan con el resto del repositorio:

```sh
docker run --rm -v "$PWD:/w" -v gw-node-modules:/w/node_modules -w /w node:22-bookworm sh scripts/ci.sh
```
