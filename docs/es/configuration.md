# Configuración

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
| `exclude` | `[]` | Usuarios que no deben tener Wrapped. |
| `rules` | ninguno | Ruta a un YAML con insignias y arquetipos propios (véase [Reglas](rules.md)). |
| `encrypt` | `false` | Cifra los datos de cada persona con su propia clave (véase [Privacidad y acceso](privacy-and-access.md)). |
| `demo_user` | `false` | Añade una persona ficticia a una instancia con datos reales. |
| `domain` | ninguno | Escribe un archivo `CNAME` para un dominio propio en GitHub Pages. |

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

`include` y `exclude` admiten `*` como comodín y se comparan con el nombre del repositorio.

## Personas y cuentas

Una persona se reconoce por su usuario en cada plataforma, no por su correo. Cuando alguien tiene cuentas en varias plataformas o instancias, se indica una sola vez:

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: github, login: ana-dev }
      - { platform: gitlab, host: gitlab.ejemplo.com, login: ana.perez }
```

En GitLab los commits llevan nombre y correo, pero no usuario. Se asocian con los miembros del proyecto y con `aliases` (nombres o correos). Los autores que no se pueden asociar aparecen en el registro de la compilación.

## Avisos

`git-wrapped reminders --config config/wrapped.yml` muestra cuántos días faltan para `publish_on` y qué aviso toca hoy (por defecto, 30, 14, 7, 3, 2 y 1 días antes). Úselo en un flujo programado para abrir una incidencia y avisar a la administración.