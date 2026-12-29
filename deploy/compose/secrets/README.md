# Secretos

Cree estos archivos antes de `docker compose up`. No se publican: están en `.gitignore`.

| Archivo | Contenido |
|---|---|
| `github_client_secret` | Secreto de cliente de la GitHub App (inicio de sesión). Vacío si no se usa GitHub. |
| `bitbucket_client_secret` | Secreto del consumidor OAuth de Bitbucket Cloud (inicio de sesión). Vacío si no se usa. |
| `worker_accounts.json` | `{}` en una instancia pública; en una instancia cifrada, el `worker-accounts.json` que escribe la compilación. |
| `github_app_private_key.pem` | Clave privada de la GitHub App que lee la organización. Vacío si no se usa. |
| `gitlab_token` | Token de acceso de grupo de GitLab con caducidad. Vacío si no se usa. |
| `neo4j_password` | Contraseña (ocho caracteres o más) del Neo4j del perfil opcional `analytics`. Solo se necesita con ese perfil. |

La compilación escribe `worker-accounts.json` con permiso de lectura solo para su propietario. El contenedor del servicio de inicio de sesión usa un usuario sin privilegios y debe poder leer la copia:

```sh
cat <carpeta de keys-out>/worker-accounts.json > secrets/worker_accounts.json
chmod 644 secrets/worker_accounts.json
```
