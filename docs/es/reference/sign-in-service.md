---
title: "Servicio de inicio de sesión"
summary: "El servicio que intercambia los códigos de acceso por tokens y entrega claves personales: puntos de acceso, variables, cabeceras y cómo ejecutarlo."
order: 40
---

El servicio de inicio de sesión es un único código con dos formas de ejecutarlo: como Worker de Cloudflare (véase la carpeta [`auth/worker`](https://github.com/didactika/git-wrapped/tree/main/auth/worker) del repositorio) o como contenedor pequeño (un servidor Node con usuario sin privilegios, sistema de archivos de solo lectura y comprobación de salud). El sitio solo necesita su dirección, que usted indica como `proxy` de los proveedores que lo usan y como `key_proxy` (véase [Configuración del inicio de sesión](page:reference/sign-in-configuration)). No almacena nada y no registra tokens.

## Puntos de acceso

| Punto de acceso | Qué hace |
|---|---|
| `POST /github/token` | Intercambia el código de autorización de la GitHub App por un token de acceso. Necesita el secreto de cliente, razón por la que el inicio de sesión con GitHub necesita el servicio. La `redirect_uri` debe pertenecer a un origen permitido. El sitio envía un verificador PKCE, que se reenvía a GitHub. |
| `POST /github/revoke` | Revoca un token de la GitHub App cuando termina una sesión. Recibe `{ "token": "…" }`; GitHub solo revoca los tokens emitidos a esa App, y a cualquier otro se responde con `401`. |
| `POST /oauth/token` | Intercambia el código de Gitea, Forgejo y Codeberg (con el verificador PKCE, sin secreto) o de Bitbucket Cloud (con el secreto del consumidor). Solo se contacta con los servidores de `GITEA_HOSTS`. |
| `POST /key` | Entrega el archivo y la clave personales de una instancia cifrada. La persona envía el token de su inicio de sesión en la cabecera `Authorization`; el servicio pregunta al proveedor quién es su propietario y busca la cuenta en `ACCOUNTS`. Con GitHub, solo acepta tokens emitidos a la GitHub App cuyo Client ID y client secret conoce (`GITHUB_CLIENT_ID` y `GITHUB_CLIENT_SECRET`) y rechaza con `401` cualquier otro token, o una respuesta de GitHub que no nombre esa App. Con GitHub, GitLab, Gitea, Forgejo y Codeberg, el identificador numérico de la persona debe ser además el `id` de la cuenta en `ACCOUNTS`; en caso contrario responde 404. Con Azure DevOps, el token debe haberse emitido a `AZURE_CLIENT_ID` para Azure DevOps en un directorio de `AZURE_TENANTS`, y la persona se identifica por los identificadores del directorio y del objeto (`tid` y `oid`), nunca por el correo ni por el nombre de inicio de sesión. Con GitLab, el token debe haberse emitido a la aplicación cuyo identificador de cliente figura en `GITLAB_HOSTS`; los tokens de acceso personal se rechazan. Con Bitbucket Cloud, la persona se identifica por el `account_id`. Con Gitea, Forgejo, Codeberg y Bitbucket Cloud, el token debe haberlo canjeado este servicio para la aplicación configurada, lo que el servicio acredita con una firma que devuelve en el canje. Responde `{ file, key, admin }`; `{ admin: true }` a una persona administradora sin Wrapped, o 404 cuando la cuenta no es ni una cosa ni otra. |
| `POST /admin/read`, `/admin/settings`, `/admin/history`, `/admin/restore` | Leen, guardan, enumeran y restauran el [almacén de ajustes](page:guides/developers/settings-store). Solo para personas administradoras que iniciaron sesión con GitHub o GitLab y figuran en `ACCOUNTS` con su identificador numérico. Un guardado indica la versión sobre la que se hizo y se rechaza si ha entrado otra entretanto. Un cambio de personas administradoras o de cuentas exige además una confirmación y un inicio de sesión de los últimos diez minutos. |
| `POST /settings/live` | Entrega a una cuenta del sitio con sesión el nombre, los idiomas y el ritmo de la historia guardados antes de la siguiente publicación. |
| `GET /health` | Responde `{"ok":true}`. La imagen lo usa para su comprobación de salud. |

## Variables

| Variable | Significado |
|---|---|
| `ALLOWED_ORIGINS` | Direcciones del sitio, separadas por comas. Obligatoria. Cualquier otro origen se rechaza. |
| `GITHUB_CLIENT_ID` | Client ID de la GitHub App. |
| `GITHUB_CLIENT_SECRET` o `GITHUB_CLIENT_SECRET_FILE` | Secreto de cliente de la GitHub App. |
| `GITLAB_HOSTS` | Instancias de GitLab para las que se entregan claves, separadas por comas, como `host=client_id`. |
| `GITEA_HOSTS` | Servidores de Gitea, Forgejo y Codeberg, separados por comas, como `host` o `host=client_id`. Solo se entregan claves para los servidores escritos con su identificador de cliente. |
| `BITBUCKET_CLIENT_ID` y `BITBUCKET_CLIENT_SECRET` o `BITBUCKET_CLIENT_SECRET_FILE` | Consumidor OAuth de Bitbucket Cloud. |
| `AZURE_CLIENT_ID`, `AZURE_TENANTS` | Aplicación de Microsoft Entra ID e identificadores (GUID) de los directorios permitidos, separados por comas. Ambas son obligatorias para entregar claves. |
| `ACCOUNTS` o `ACCOUNTS_FILE` | Contenido de `worker-accounts.json` (instancias cifradas). |
| `ACCOUNTS_PARTS` y `ACCOUNTS_1` … `ACCOUNTS_<n>` | El mismo mapa en partes, para un equipo que no cabe en un secreto (un secreto de Cloudflare admite 5 KB); es el contenido de `worker-secrets.json`. `ACCOUNTS_PARTS` es su número. Cuando está definido se ignora `ACCOUNTS`, así como las partes que superen ese número; si falta una de las partes o no es válida, `/key` responde 501 a todas las personas. |
| `SETTINGS_REPOSITORY`, `SETTINGS_APP_ID`, `SETTINGS_APP_KEY` | El [almacén de ajustes](page:guides/developers/settings-store): su repositorio y la App que escribe en él. |
| `SETTINGS_DIR` | Solo en el contenedor: carpeta donde guarda la administración (véase [Guardar desde la administración](page:guides/developers/self-hosted-deployment#guardar-desde-la-administración)). |
| `SETTINGS_DATABASE_URL` o `SETTINGS_DATABASE_URL_FILE` | Solo en el contenedor: base de datos donde guarda la administración. También `SETTINGS_DATABASE_USER`, `SETTINGS_DATABASE_PASSWORD` (o sus `_FILE`) y `SETTINGS_DATABASE_PLAINTEXT_HOSTS`. |
| `RATE_LIMIT_PER_MINUTE` | Peticiones POST por dirección y minuto (30 por defecto, `0` lo desactiva). |
| `TRUSTED_PROXIES` | Cuántos proxies delante del servicio añaden su dirección a `X-Forwarded-For` (0 por defecto). |
| `PORT`, `HOST` | Puerto de escucha (8080) y dirección (`0.0.0.0`). |

`GITLAB_HOSTS` debe enumerar cada instancia de GitLab para la que se entregan claves, con el identificador de cliente de la aplicación con la que el sitio inicia sesión (`GITLAB_HOSTS=gitlab.example.com=su-id-de-cliente`). Un servidor que no figure se rechaza, y uno sin identificador de cliente no entrega claves.

Las cuentas de GitHub, GitLab, Gitea, Forgejo y Codeberg se identifican por su nombre de usuario y su identificador numérico a la vez (véase [Instancia cifrada](page:guides/developers/encrypted-instance)): quien ocupe un nombre de usuario liberado no recibe nada. Cuando una persona cambie de nombre de usuario, actualice `login` en `people` y vuelva a compilar el sitio.

## Medidas de seguridad

- **Orígenes**: solo las direcciones de `ALLOWED_ORIGINS` reciben cabeceras CORS; cualquier otro POST se rechaza con 403 antes de llegar a un proveedor. La `redirect_uri` del intercambio con GitHub debe pertenecer a una de ellas.
- **Flujo de inicio de sesión**: el sitio genera un `state` aleatorio en cada intento y lo comprueba al volver el proveedor. GitLab, Gitea, Forgejo, Codeberg y Azure DevOps usan además PKCE; Bitbucket Cloud no lo ofrece, por lo que su secreto permanece en el servicio. GitHub usa también PKCE, con el verificador que reenvía el servicio.
- **Límite de ritmo**: 30 peticiones POST por minuto y dirección por defecto; se responde con `429` y `Retry-After`. Añada el límite de su proxy o de Cloudflare como segunda capa.
- **Sin tokens en registros**: ningún token se escribe en registros, respuestas ni mensajes de error, y no se almacena nada.
- **Cabeceras**: toda respuesta lleva `Cache-Control: no-store`, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, una `Content-Security-Policy` que no permite nada, `X-Frame-Options: DENY` y `Strict-Transport-Security`. El servidor del sitio añade `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` y `Permissions-Policy`.
- **Secretos**: solo por el entorno o por archivos montados, nunca en una imagen, un valor del chart ni un ConfigMap.
- **Contenedores**: sin root, sistema de archivos raíz de solo lectura, sin capacidades, sin escalada de privilegios, sin token de cuenta de servicio, con límites de recursos y sondas.
