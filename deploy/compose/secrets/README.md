# Secretos

Cree estos archivos antes de `docker compose up`. No se publican: están en `.gitignore`.

| Archivo | Contenido |
|---|---|
| `github_client_secret` | Secreto de cliente de la GitHub App (inicio de sesión). Vacío si no se usa GitHub. |
| `bitbucket_client_secret` | Secreto del consumidor OAuth de Bitbucket Cloud (inicio de sesión). Vacío si no se usa. |
| `worker_accounts.json` | `{}` en una instancia pública y en el primer arranque de una cifrada; después, el `worker-accounts.json` que escribe la compilación. |
| `master_key` | Instancias cifradas (`encrypt: true`): la clave maestra, creada una sola vez. Vacío en una instancia pública. |
| `github_app_private_key.pem` | Clave privada de la GitHub App que lee la organización. Vacío si no se usa. |
| `gitlab_token` | Token de acceso de grupo de GitLab con caducidad. Vacío si no se usa. |
| `neo4j_password` | Contraseña (ocho caracteres o más) del Neo4j del perfil opcional `analytics`. Solo se necesita con ese perfil. |

## Otras credenciales

Cualquier credencial de una fuente se puede escribir en `.env` (`NOMBRE='valor'`, con comillas simples para que Compose no interprete `$` ni `#`; si el valor contiene una comilla simple, use un archivo) o guardar en un archivo dentro de `sources/` y señalar en `.env` con `NOMBRE_FILE=/run/credentials/archivo`. El archivo tiene prioridad sobre la variable; uno que no existe o está vacío no cuenta. No hace falta modificar `docker-compose.yml`. La sincronización y la exportación reciben `.env` entero: los secretos del servicio de inicio de sesión van solo en sus archivos. Aplique a esos archivos los mismos permisos que a los demás (grupo 1000).

## Permisos

Cada contenedor usa un usuario sin privilegios y solo necesita leer sus archivos. En un servidor Linux, deje la escritura a quien administra, la lectura al grupo del contenedor y nada al resto:

```sh
chmod 640 github_client_secret bitbucket_client_secret worker_accounts.json github_app_private_key.pem gitlab_token master_key
sudo chgrp 65532 github_client_secret bitbucket_client_secret worker_accounts.json   # servicio de autenticación
sudo chgrp 1000 github_app_private_key.pem gitlab_token master_key                    # sincronización
```

Con el perfil `analytics`, aplique también `chmod 640 neo4j_password` y `sudo chgrp 1000 neo4j_password`. Con Docker sin raíz o con `userns-remap`, los identificadores del anfitrión son otros.

## Instancia cifrada

1. Cree la clave maestra una sola vez y guarde una copia en un gestor de secretos:

   ```sh
   docker run --rm node:22-alpine node -p "require('crypto').randomBytes(32).toString('base64url')" > secrets/master_key
   ```

2. Deje `{}` en `secrets/worker_accounts.json` y arranque con `docker compose up -d --build`. Sin clave maestra, la sincronización no publica una instancia cifrada.
3. Cuando el registro (`docker compose logs sync`) diga que el sitio está publicado, entregue las cuentas al servicio de autenticación (desde la carpeta `deploy/compose`):

   ```sh
   docker compose run --rm --no-deps -T --entrypoint cat sync /keys/worker-accounts.json > secrets/worker_accounts.json
   docker compose up -d --force-recreate auth
   ```

4. Para repartir los enlaces personales, copie el archivo de claves, envíe a cada persona el suyo (la dirección del sitio seguida de `/` y del campo `link`) y borre la copia:

   ```sh
   umask 077
   docker compose run --rm --no-deps -T --entrypoint cat sync /keys/keys.json > keys.json
   ```

Repita el paso 3 cuando se incorporen personas o cambie la lista `admins`.
