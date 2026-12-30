---
title: "Configuración"
summary: "Cada opción de config/wrapped.yml: claves generales, fuentes, personas y cuentas, módulos y recordatorios."
order: 10
---


El archivo es YAML y se valida al compilar. Un archivo no válido detiene la compilación con un mensaje que indica el campo.

| Clave | Valor por defecto | Significado |
|---|---|---|
| `title` | `Wrapped` | Nombre que aparece en la cabecera. |
| `languages` | `[en, es]` | Idiomas que se ofrecen. Un idioma solo se ofrece si existe su archivo. |
| `timezone` | `UTC` | Zona horaria para horas, días y días de la semana, por ejemplo `Europe/Madrid`. |
| `story.slide_seconds` | `10` | Segundos que permanece una pantalla normal de la historia antes de la siguiente, un número entero entre 4 y 30. Las pantallas con más que leer duran más en proporción. El tiempo cuenta desde que la pantalla termina de aparecer. Se ajusta en **Ritmo del Wrapped**, en la página [Ajustes y pantallas](page:guides/administrators/settings-and-screens). |
| `period.mode` | `calendar-year` | `calendar-year`, `rolling-12-months`, `half-year`, `quarter`, `three-years` o `custom`. |
| `period.year` | según la fecha | Año para los modos basados en el calendario. |
| `period.rollover` | `02-01` | Con `calendar-year` y sin `period.year`: día y mes (`MM-DD`) en que el año nuevo pasa a ser el actual (véase [Cambio de año](page:concepts/how-it-works#cambio-de-año)). |
| `period.start` y `period.months` | ninguno | Con `custom`: día y mes de inicio (`MM-DD`, un día que exista todos los años) y cuántos meses abarca. |
| `period.compare_previous` | `true` | El interruptor **Comparar con el periodo anterior** de la página de datos. Con `false` ninguna pantalla compara con un periodo anterior: estadísticas, comparación de años, paneles de detalle, variación del panel e imágenes para compartir. Un periodo que sigue en curso se compara con el mismo tramo del año anterior, nunca con el año completo. Las comparaciones dentro de un mismo periodo, como un mes con el mes anterior, se mantienen. |
| `settings.dir` | ninguno | Carpeta con los ajustes [guardados desde la administración](page:guides/developers/self-hosted-deployment#guardar-desde-la-administración), relativa a `wrapped.yml`. Sus valores sustituyen a los de este archivo. Una carpeta situada fuera de la de la configuración debe ser la de la variable `SETTINGS_DIR`. |
| `publish_on` | ninguno | Día y mes (`MM-DD`) en que se genera el Wrapped. Lo usa `git-wrapped reminders`. |
| `visibility` | `public` | `public` lee solo repositorios públicos. `all` lee todo lo que el token pueda leer. |
| `publish_private_data_unencrypted` | `false` | Obligatoria con `visibility: all` y `encrypt: false`: confirma que el sitio publica, en archivos legibles, nombres de repositorios privados y mensajes de commit (véase [Privacidad y acceso](page:concepts/privacy-and-access)). |
| `people_mode` | `all-contributors` | `all-contributors` crea un Wrapped para toda persona con contribuciones. `list` solo para `people`. |
| `settings` | ninguno | `{ dir }`: carpeta, relativa al archivo de configuración, del [almacén de ajustes](page:guides/developers/settings-store). Sus valores se aplican por encima de los de este archivo. |
| `archive` | desactivado | `{ dir }`: conserva lo calculado sobre cada año cerrado en esa carpeta, relativa al archivo de configuración (véase [Conservar los años cerrados](page:guides/administrators/keep-the-years)). Solo con `calendar-year` e `history: all`. |
| `history` | `all` | `all` carga todo el historial para ver varios años. `period` carga solo el periodo elegido. |
| `years` | ninguno (todos los años) | Qué años se publican (véase [Años publicados](#años-publicados)). Solo con `calendar-year`. |
| `people` | `[]` | Personas con varias cuentas o alias (véase más abajo). |
| `exclude` | `[]` | Usuarios que no deben tener Wrapped. Un nombre se aplica a las cuentas con ese usuario en todas las plataformas; en un usuario que es una dirección de correo, también se aplica la parte anterior a `@`. |
| `rules` | ninguno | Ruta a un YAML con insignias y arquetipos propios (véase [Reglas](page:reference/rules)). |
| `modules` | `[]` | Módulos que añaden datos, pantallas y reglas: una ruta del repositorio, o `{ path, options }` (véase [Módulos](page:guides/developers/modules)). |
| `encrypt` | `false` | Cifra los datos de cada persona con su propia clave (véase [Privacidad y acceso](page:concepts/privacy-and-access)). |
| `demo` | `false` | Marca todo el sitio como demostración con datos ficticios: un aviso indica que los cambios permanecen en la pestaña del navegador y no se envían. Sin `sources`, `build` crea un equipo ficticio y una persona de ejemplo con un año distinto desde 2022. Lo usa `git-wrapped demo`. |
| `demo_user` | `false` | Añade una persona ficticia a una instancia con datos reales. |
| `domain` | ninguno | Escribe un archivo `CNAME` para un dominio propio en GitHub Pages. |
| `url` | a partir de `domain` | Dirección pública del sitio, como `https://example.org/wrapped/`. Con ella, un enlace compartido muestra una imagen de vista previa. |
| `auth` | ninguno | Proveedores de acceso y servicio de claves (véase [Configuración del inicio de sesión](page:reference/sign-in-configuration)). |
| `analytics` | ninguno | Exportación opcional a una base de datos (véase [Exportación a base de datos](page:reference/analytics)). |
| `admins` | `[]` | Usuarios que reciben el rol de administración al iniciar sesión: `login` para una cuenta de github.com, `servidor/usuario` para cualquier otra. Solo recibe el rol la cuenta escrita, no las demás cuentas de la misma persona. |
| `admin_by_link` | `false` | Solo en instancias cifradas. Con `true`, el enlace personal de una persona con una cuenta en `admins` abre también el área de administración. Sirve para empezar a administrar antes de configurar el inicio de sesión: consulte [Administrar con un enlace personal](page:guides/administrators/configure-sign-in). |
| `personal_links` | `true` | Solo en instancias cifradas. Con `false` no hay enlaces personales: la única forma de entrar es un proveedor de inicio de sesión con el servicio de claves. Consulte [Desactivar los enlaces personales](page:guides/administrators/configure-sign-in). |
| `notifications` | ninguno | Dónde se publican los avisos de que un año está abierto (consulte [Avisos](#avisos)). Solo con `calendar-year`. |
| `notify` | desactivado | `{ enabled, except_years }`: el interruptor de los avisos y los años que no se anuncian. |

## Fuentes

```yaml
sources:
  - type: github
    org: mi-org
    token_env: GITHUB_TOKEN      # variable de entorno con un token de solo lectura
    repos: { include: ["*"], exclude: ["legacy_*"], archived: false, forks: false }
  - type: gitlab
    host: gitlab.ejemplo.com
    groups: [grupo-a, grupo-b]   # se incluyen los subgrupos
    token_env: GITLAB_TOKEN
  - type: git
    path: ./un-clon
```

`type` es uno de `github`, `gitlab`, `bitbucket`, `bitbucket-server`, `gitea`, `forgejo`, `codeberg`, `gogs`, `azure-devops`, `sourcehut`, `gerrit`, `git` o `git-remote`. Los campos, las credenciales y los permisos de cada uno figuran en [Plataformas](page:reference/platforms).

`include` y `exclude` admiten `*` como comodín y se comparan con el nombre del repositorio.

## Personas y cuentas

Una persona se reconoce por su usuario en cada plataforma, no por su correo; en Bitbucket Cloud el `login` es el `account_id`, y una cuenta de Azure DevOps admite además `tenant` y `subject`, que reconocen a la persona cuando inicia sesión; una cuenta de GitHub, GitLab, Gitea, Forgejo o Codeberg admite un `id` opcional, el identificador numérico del usuario, que impide que un nombre de usuario liberado pase a otra persona (véase [Instancia cifrada](page:guides/developers/encrypted-instance)). La página de cada [plataforma](page:reference/platforms) da los detalles. Cuando alguien tiene cuentas en varias plataformas o instancias, se indica una sola vez:

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: github, login: ana-dev }
      - { platform: gitlab, host: gitlab.ejemplo.com, login: ana.perez }
      - { platform: codeberg, login: ana }
```

`platform` admite cualquiera de los tipos de fuente. `host` es obligatorio en las plataformas sin servidor propio: Bitbucket Server, Gitea, Forgejo, Gogs y Gerrit. Las cuentas automatizadas se reconocen por las convenciones de cada plataforma (nombres que terminan en `[bot]`, `-bot` o `_bot`, que empiezan por `bot-`, y las cuentas de automatización conocidas) y no tienen Wrapped. El registro de la compilación nombra las cuentas que quedan fuera; para conservar una que pertenezca a una persona, añádala a `people`. Nunca se publica una dirección de correo: una cuenta que es un correo aparece con la parte anterior a `@`.

En GitLab, los commits llevan nombre y correo, pero no usuario. La forma de asignarlos se describe en [GitLab](page:reference/platforms/gitlab). Un nombre o correo que dos personas de `people` incluyan en `aliases` no se asigna a ninguna. Los autores que no se pueden asociar figuran en el registro de la compilación.

## Años publicados

```yaml
years:
  open: []              # o "all", [2023, 2024], { last: 3 } o { from: 2020 }
  automatic_from: 2027  # desde este año, cada uno se abre por sí solo
  closed: []            # no se publican nunca
```

Sin la clave `years` se publican todos los años con actividad, y la compilación lo indica. Con ella, un año se publica cuando figura en `open`, o cuando es `automatic_from` o posterior y ha llegado su día de generación, y no figura en `closed`. El día de generación es `publish_on` de ese año (del año siguiente cuando ese día es anterior a `period.rollover`); sin `publish_on`, el 1 de enero del año siguiente, en la zona horaria de la instancia. `{ last: n }` cuenta hacia atrás desde el año actual. `git-wrapped init` escribe `open: []` con `automatic_from` en el año siguiente, de modo que una instancia nueva no publica nada hasta entonces o hasta que se indiquen años en `open`.

Un año que no se publica no aparece en ningún archivo del sitio: ni en los Wrapped, ni en la lista de personas, ni en el resumen de la administración, ni en los datos de los módulos, y ninguna pantalla compara con él. Un año se abre o se cierra con la siguiente compilación.

En una instancia cifrada, una persona con una cuenta en `admins` recibe además una vista previa de sus propios años ocultos, que solo abre su clave. Una instancia sin cifrado no tiene vista previa. El sitio de demostración y la persona de demostración muestran todos los años.

## Módulos

```yaml
modules:
  - ./modules/talks
  - path: ./modules/otro
    options: { file: ../data/otro.json }
```

El formato de un módulo se describe en [Módulos](page:guides/developers/modules).

## Inicio de sesión y administración

Las claves `auth` y `admins` se describen en [Configuración del inicio de sesión](page:reference/sign-in-configuration).

## Recordatorios

`git-wrapped reminders --config config/wrapped.yml` imprime cuántos días faltan para `publish_on` y qué recordatorio toca hoy (de forma predeterminada, 30, 14, 7, 3, 2 y 1 días antes). Úselo en un flujo de trabajo programado para abrir una incidencia y avisar a la administración. Véase [Línea de órdenes](page:reference/command-line).

## Avisos

Los avisos dicen que el Wrapped de un año está abierto (véase [Recibir un aviso cuando se abra un año](page:guides/be-told-when-a-year-opens)). Solo se envían cuando `notifications` está configurado **y** `notify.enabled` es `true`; de forma predeterminada no existe ninguno de los dos. El interruptor y los años excluidos se pueden cambiar también en la página **Ajustes y pantallas** de la administración.

```yaml
notifications:
  site_url: https://wrapped.example.org/
  channels:
    - type: github-issue          # repository: owner/name (by default, that of the workflow)
    - type: gitlab-issue
      host: gitlab.example.com
      project: group/notices
    - type: webhook               # address in WRAPPED_WEBHOOK_URL
notify:
  enabled: true
  except_years: [2027]
```

- **Suscripción.** Cada año que sigue cerrado tiene una incidencia. Quien se suscribe a ella recibe el aviso cuando el año se abre; al cancelar la suscripción deja de recibirlo. Se necesita una cuenta que pueda abrir el repositorio o proyecto de las incidencias.
- **Qué se envía.** El año y `site_url`, y nada más.
- **Una sola vez.** El comentario publicado es el registro de lo enviado. Un año que ya estaba abierto al activar los avisos no se anuncia nunca.
- **Plazo.** Un año se anuncia el día en que se genera o en los siete días siguientes. Si los avisos están desactivados durante ese tiempo, o el año se abre más tarde, no se envía aviso de él.
- **Webhook.** Un webhook entrante de Slack o Mattermost. Se envía una vez, desde el primer canal de incidencias, y no se repite si falla.
- **Comprobación.** Si no se puede comprobar la identidad del token, su rol o el registro, no se envía nada.
- **Quien observa.** Quien observa el repositorio o proyecto recibe las notificaciones de la plataforma sobre sus incidencias. Un repositorio dedicado a los avisos lo evita.

| Canal | Credencial |
|---|---|
| `github-issue` | El token del flujo de trabajo con `issues: write`, o el de una GitHub App con “Issues: read and write” instalada solo en el repositorio de las incidencias. No se aceptan tokens personales. |
| `gitlab-issue` | Un token de acceso de proyecto con el rol Guest y el alcance `api`, en `GITLAB_NOTIFY_TOKEN`. No se aceptan tokens personales. |
| `webhook` | Su dirección, en `WRAPPED_WEBHOOK_URL`. |

Ejecute `git-wrapped notify` después de cada publicación. El trabajo para GitHub Actions está en `deploy/github/notify.yml` y el de GitLab CI en `deploy/gitlab/notify.gitlab-ci.yml`. `git-wrapped notify --config config/wrapped.yml --dry-run` muestra lo que se enviaría sin contactar con nadie.
