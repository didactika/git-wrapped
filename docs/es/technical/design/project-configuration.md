---
id: CFG
status: reviewed
origin: code
sourceOfTruth: code
---

# Configuración del proyecto

| Elemento | Valor |
| --- | --- |
| Lenguaje | TypeScript 5, Node.js 22.24 o posterior |
| Framework | Preact y Vite (sitio), zod (configuración), Worker de Cloudflare o servidor Node (servicio de inicio de sesión) |
| Persistencia | Archivos JSON estáticos, opcionalmente cifrados; sin base de datos |
| Pruebas | Vitest |
| Compilar y ejecutar | `docker run --rm -v "$PWD:/w" -w /w node:22-bookworm sh scripts/ci.sh` instala, comprueba tipos, prueba, compila y comprueba el sitio generado; `git-wrapped build` escribe un sitio. |

## Variables de entorno

| Variable | La usa | Obligatoria | Descripción |
| --- | --- | --- | --- |
| `GITHUB_TOKEN`, `GITLAB_TOKEN` | compilación | Una por fuente | Tokens de solo lectura; los nombres pueden cambiarse con `token_env`. |
| `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY_FILE` / `GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_INSTALLATION_ID` | compilación | En lugar de un token | GitHub App que lee la organización. |
| `<NOMBRE>_FILE` | compilación | Con cualquier variable de credencial | Archivo que contiene el valor; tiene prioridad sobre `<NOMBRE>`. |
| `GW_DEPLOYMENT` | compilación | Lo definen Compose, los manifiestos y el chart | Tipo de despliegue que describe el área de administración. Se detecta cuando falta. |
| `WRAPPED_MASTER_KEY` | compilación | Instancias cifradas | Secreto maestro de al menos 256 bits en base64url. |
| `GITHUB_REPOSITORY`, `GITHUB_WORKFLOW_REF`, `GW_WORKFLOW` | compilación | No | Repositorio y flujo de trabajo que inicia la pestaña Sincronizar. |
| `SITE_DIR`, `CONFIG`, `CACHE`, `KEYS_OUT`, `SYNC_ONCE`, `SYNC_INTERVAL_SECONDS`, `SYNC_RETRY_SECONDS`, `KEEP_RELEASES`, `GITLAB_TOKEN_FILE`, `WRAPPED_MASTER_KEY_FILE` | sincronización | No | Carpetas, calendario y secretos montados como archivos. |
| `ALLOWED_ORIGINS`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITLAB_HOSTS`, `ACCOUNTS` (o `ACCOUNTS_PARTS` con `ACCOUNTS_<n>`), `RATE_LIMIT_PER_MINUTE`, `TRUSTED_PROXIES`, `PORT`, `HOST` | servicio de inicio de sesión | `ALLOWED_ORIGINS` | Véase la referencia del servicio de inicio de sesión. |
