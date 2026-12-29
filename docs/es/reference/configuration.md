---
title: "Configuración"
summary: "Cada opción de config/wrapped.yml: claves generales, fuentes, personas y cuentas, datos de impacto y recordatorios."
order: 10
---


El archivo es YAML y se valida al compilar. Un archivo no válido detiene la compilación con un mensaje que indica el campo.

| Clave | Valor por defecto | Significado |
|---|---|---|
| `title` | `Wrapped` | Nombre que aparece en la cabecera. |
| `edition` | `community` | `community` o `team`. La edición del equipo añade pantallas de impacto cuando un proveedor aporta esos datos. |
| `languages` | `[es, en]` | Idiomas que se ofrecen. Un idioma solo se ofrece si existe su archivo. |
| `timezone` | `UTC` | Zona horaria para horas, días y días de la semana, por ejemplo `Europe/Madrid`. |
| `period.mode` | `calendar-year` | `calendar-year`, `rolling-12-months`, `half-year`, `quarter`, `three-years` o `custom`. |
| `period.year` | año actual | Año para los modos basados en el calendario. |
| `period.start` y `period.months` | ninguno | Con `custom`: día y mes de inicio (`MM-DD`) y cuántos meses abarca. |
| `publish_on` | ninguno | Día y mes (`MM-DD`) en que se genera el Wrapped. Lo usa `git-wrapped reminders`. |
| `visibility` | `public` | `public` lee solo repositorios públicos. `all` lee todo lo que el token pueda leer. |
| `people_mode` | `all-contributors` | `all-contributors` crea un Wrapped para toda persona con contribuciones. `list` solo para `people`. |
| `history` | `all` | `all` carga todo el historial para ver varios años. `period` carga solo el periodo elegido. |
| `people` | `[]` | Personas con varias cuentas o alias (véase más abajo). |
| `exclude` | `[]` | Usuarios que no deben tener Wrapped. Un nombre se aplica a las cuentas con ese usuario en todas las plataformas; en un usuario que es una dirección de correo, también se aplica la parte anterior a `@`. |
| `rules` | ninguno | Ruta a un YAML con insignias y arquetipos propios (véase [Reglas](page:reference/rules)). |
| `impact` | ninguno | Ruta, relativa al archivo de configuración, a un JSON con datos de impacto por persona (véase [Datos de impacto](#datos-de-impacto)). |
| `encrypt` | `false` | Cifra los datos de cada persona con su propia clave (véase [Privacidad y acceso](page:concepts/privacy-and-access)). |
| `demo` | `false` | Marca todo el sitio como demostración con datos ficticios: un aviso indica que no se guarda nada. Lo usa `git-wrapped demo`. |
| `demo_user` | `false` | Añade una persona ficticia a una instancia con datos reales. |
| `domain` | ninguno | Escribe un archivo `CNAME` para un dominio propio en GitHub Pages. |
| `auth` | ninguno | Proveedores de acceso y servicio de claves (véase [Configuración del inicio de sesión](page:reference/sign-in-configuration)). |
| `analytics` | ninguno | Exportación opcional a una base de datos (véase [Exportación a base de datos](page:reference/analytics)). |
| `admins` | `[]` | Usuarios que reciben el rol de administración al iniciar sesión: `login` para una cuenta de github.com, `servidor/usuario` para cualquier otra. |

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

Una persona se reconoce por su usuario en cada plataforma, no por su correo; en Bitbucket Cloud el `login` es el `account_id`, y una cuenta de Azure DevOps admite además `tenant` y `subject` para las instancias cifradas (véase la página de cada [plataforma](page:reference/platforms)). Cuando alguien tiene cuentas en varias plataformas o instancias, se indica una sola vez:

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: github, login: ana-dev }
      - { platform: gitlab, host: gitlab.ejemplo.com, login: ana.perez }
      - { platform: codeberg, login: ana }
```

`platform` admite cualquiera de los tipos de fuente. `host` es obligatorio en las plataformas sin servidor propio: Bitbucket Server, Gitea, Forgejo, Gogs y Gerrit. Las cuentas automatizadas se reconocen por las convenciones de cada plataforma y no tienen Wrapped. Nunca se publica una dirección de correo: una cuenta que es un correo aparece con la parte anterior a `@`.

En GitLab los commits llevan nombre y correo, pero no usuario. Se asocian con los miembros del proyecto y con `aliases` (nombres o correos). Los autores que no se pueden asociar aparecen en el registro de la compilación.

## Datos de impacto

La edición del equipo puede mostrar hasta dónde llega el trabajo de cada persona (cuentas, sitios, países, el complemento más usado, primer y último uso). Esas cifras no proceden de git: un proveedor las escribe en un archivo JSON y `impact` apunta a él:

```yaml
impact: ../data/impact.json
```

El archivo asocia el `id` de cada persona (el de `people`) con sus cifras:

```json
{
  "ana": {
    "accounts": 1200, "teachers": 80, "students": 1100,
    "sites": 4, "countries": 2, "courses": 30, "actions": 50000,
    "topPlugin": { "name": "local_demo", "accounts": 400, "monthly": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
    "firstUse": "01-02 08:00", "lastUse": "12-20 18:00", "peakHour": "Tue 10:00"
  }
}
```

Solo `accounts` es obligatorio para cada persona. Las pantallas de impacto aparecen para las personas con entrada: la de alcance siempre, y las del globo, el complemento y el pulso cuando existen `sites`, `topPlugin` y `firstUse`. Las personas sin entrada no las reciben. Si el archivo no existe, la compilación continúa sin pantallas de impacto y escribe un aviso en el registro. Un archivo no válido detiene la compilación con un mensaje que indica el campo.

## Inicio de sesión y administración

Las claves `auth` y `admins` se describen en [Configuración del inicio de sesión](page:reference/sign-in-configuration).

## Recordatorios

`git-wrapped reminders --config config/wrapped.yml` imprime cuántos días faltan para `publish_on` y qué recordatorio toca hoy (de forma predeterminada, 30, 14, 7, 3, 2 y 1 días antes). Úselo en un flujo de trabajo programado para abrir una incidencia y avisar a la administración. Véase [Línea de órdenes](page:reference/command-line).
