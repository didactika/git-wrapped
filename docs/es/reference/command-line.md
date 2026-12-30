---
title: "Línea de órdenes"
summary: "Las órdenes de git-wrapped, sus opciones y las variables de entorno que leen."
order: 50
---

El paquete no está publicado en npm. Use la imagen de Docker, o compile un clon del repositorio y ejecute `node packages/cli/dist/cli.js` donde esta página escribe `git-wrapped`:

```sh
git clone https://github.com/didactika/git-wrapped.git && cd git-wrapped
npm ci && npm run build
```

```sh
git-wrapped <orden> [opciones]
```

| Orden | Qué hace |
|---|---|
| `init [--dir .] [--platform github]` | Crea un `config/wrapped.yml` de ejemplo con una fuente de la [plataforma](page:reference/platforms) elegida. Nunca sobrescribe un archivo existente. |
| `sources list [--json]` | Muestra las plataformas: campos, variable del token, permisos mínimos y cifras que aporta cada una. |
| `collect --config <yml> [--cache f]` | Lee las fuentes y guarda los datos en un archivo de caché (por defecto `.wrapped/dataset.json`). |
| `archive-restore --config <yml>` | Solo en GitHub Actions: trae el [archivo de años cerrados](page:guides/administrators/keep-the-years) de la rama `wrapped-archive`. La Action lo ejecuta. |
| `build --config <yml> --out <dir>` | Calcula, cifra si se solicita y escribe el sitio. |
| `notify --config <yml> [--dry-run]` | Envía los [avisos](page:reference/configuration#avisos) de los años que se han abierto; `--dry-run` los muestra sin contactar con nadie. |
| `settings export --config <yml> --dir <dir>` | Escribe el primer [almacén de ajustes](page:guides/developers/settings-store) a partir de la configuración; no sobrescribe. |
| `settings import --config <yml> --from <dir>` | Escribe los ajustes guardados de nuevo en la configuración. |
| `demo --out <dir> [--modules list] [--domain d]` | Escribe un sitio con una persona y una organización ficticias, con los dos roles de demostración. |
| `export --to <motor> [--config <yml>] [--from-cache] [--dry-run]` | Copia los datos a una base de datos propia. Opcional. Véase [Exportación a base de datos](page:reference/analytics). |
| `reminders --config <yml> [--remind 30d,14d,7d,3d,2d,1d] [--today AAAA-MM-DD]` | Imprime los días que faltan para `publish_on` y el recordatorio que toca hoy. |
| `settings export --config <yml> --dir <dir>` | Escribe en una carpeta los primeros [ajustes guardados](page:guides/developers/self-hosted-deployment#guardar-desde-la-administración) a partir de la configuración. Nunca sobrescribe. |
| `settings import --config <yml> --from <dir>` | Escribe de nuevo en la configuración los ajustes guardados. |
| `settings pull --dir <dir> [--config <yml>]` | Escribe en una carpeta los últimos ajustes de la base de datos de `SETTINGS_DATABASE_URL`. Con `--config`, escribe allí los primeros si no contiene ninguno. |
| `i18n new <código> [--dir packages/web/src/locales]` | Copia los textos en inglés a un archivo de idioma nuevo. |

## Opciones de `build`

| Opción | Significado |
|---|---|
| `--config` | Archivo de configuración. Por defecto `config/wrapped.yml`. |
| `--out` | Carpeta de salida. Por defecto `dist`. |
| `--cache` | Caché de los datos recogidos. Debe estar fuera de la carpeta de salida. Por defecto `.wrapped/dataset.json`. |
| `--from-cache` | Reutiliza la caché en lugar de leer de nuevo las fuentes. |
| `--keys-out` | Archivo para las claves personales de una instancia cifrada. Debe estar fuera de la carpeta de salida. Junto a él se escriben otros dos archivos: `worker-accounts.json` y `worker-secrets.json`. Ninguno contiene el secreto maestro. |
| `--web` | Carpeta con la aplicación web compilada, cuando no está junto a la orden. |
| `--csp-connect` | Orígenes adicionales, separados por comas, con los que puede comunicarse el sitio. Las direcciones de acceso de la configuración se añaden solas. |
| `--csp-style-inline` | Permite elementos de estilo en la política de seguridad de contenido. |
| `--modules` | [Módulos](page:guides/developers/modules) adicionales, separados por comas, que se suman a los de la configuración. |
| `--status-file` | Archivo en el que una compilación que falla escribe el estado de las credenciales, cuando falta una o se rechaza. Su carpeta debe existir. En una instancia cifrada este archivo no se escribe: se vuelven a cifrar las copias para las personas administradoras de la carpeta `admin` situada junto a él, lo que requiere la clave maestra y `--keys-out`. |
| `--rebuild-years` | `all` o años separados por comas: calcula de nuevo esos [años archivados](page:guides/administrators/keep-the-years). |
| `--force` | Con `--rebuild-years`, reemplaza un año también cuando las fuentes dan menos que el archivo. |
| `--forget` | Identificador de una persona cuyos años archivados se borran. |
| `--require-master-key` | En una instancia cifrada, se detiene sin compilar cuando falta `WRAPPED_MASTER_KEY`. La sincronización autoalojada y la Action de git-wrapped la usan siempre. |

## Variables de entorno

| Variable | Se usa para |
|---|---|
| `GITHUB_TOKEN`, `GITLAB_TOKEN` y similares | Tokens de solo lectura. Cada [plataforma](page:reference/platforms) tiene su propio nombre, que puede cambiarse con `token_env` en cada fuente. |
| `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY_FILE` o `GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_INSTALLATION_ID` | Leer GitHub con una GitHub App en lugar de un token. Véase [Credenciales](page:guides/developers/credentials). |
| `WRAPPED_MASTER_KEY` | Secreto maestro de una instancia cifrada (al menos 256 bits, base64url). |
| `WRAPPED_MASTER_KEY_PREVIOUS` | La clave maestra anterior, para la única compilación que cambia la clave del [archivo](page:guides/administrators/keep-the-years#cambiar-la-clave-maestra). |
| `WRAPPED_MASTER_KEY_FILE` | Solo en la sincronización autoalojada: archivo que contiene `WRAPPED_MASTER_KEY`. La orden lee la variable, no el archivo. |
| `GITHUB_REPOSITORY` | En GitHub Actions: el repositorio que inicia la página **Sincronización**. |
| `GW_WORKFLOW` | Nombre del archivo del flujo de trabajo que inicia la página **Sincronización**. Por defecto: el flujo que ejecuta la compilación en GitHub Actions, o `wrapped.yml`. |

Toda variable de credencial de una fuente, y `GITHUB_APP_PRIVATE_KEY`, puede entregarse también como archivo con el sufijo `_FILE`, que tiene prioridad.

Los tokens se leen del entorno, nunca del archivo de configuración, y no aparecen en la salida ni en los registros.

## Idioma de los mensajes

Los mensajes sobre una configuración no válida, una clave obsoleta o un secreto inutilizable se escriben en español o en inglés. Todas las órdenes admiten `--lang es` o `--lang en`; sin esa opción decide la variable de entorno `LANG`, y se usa el inglés cuando ninguna indica español. Los demás mensajes de la línea de órdenes están en español.

## Salida

Una orden que falla imprime un mensaje que nombra el problema y termina con un código distinto de cero. Una configuración no válida detiene la compilación con el nombre del campo.
