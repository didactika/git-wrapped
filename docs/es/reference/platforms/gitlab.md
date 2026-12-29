---
title: "GitLab"
summary: "Lectura de grupos de GitLab en gitlab.com o en un servidor propio: credenciales, permisos, cuentas e inicio de sesión."
order: 20
---

## Fuente

```yaml
sources:
  - type: gitlab
    host: gitlab.example.com
    groups: [my-group]
    token_env: GITLAB_TOKEN
```

| Campo | Obligatorio | Significado |
|---|---|---|
| `groups` | Sí | Grupos, con sus subgrupos. |
| `host` | No | Nombre del servidor, sin esquema ni ruta, por ejemplo git.example.com. Por defecto: `gitlab.com`. |
| `token_env` | No | Nombre de la variable de entorno que contiene el token de solo lectura. Por defecto: `GITLAB_TOKEN`. |
| `repos` | No | Qué repositorios se leen: include, exclude (patrones con *), archived y forks. |

## Permisos mínimos

- `read_api`
- `read_repository`

## Credenciales

Cree un token de acceso de grupo con los ámbitos de la tabla anterior, el rol Reporter y una fecha de caducidad. Los pasos están en [Credenciales](page:guides/developers/credentials).

## Qué se lee

Los proyectos de cada grupo de `groups`, incluidos los subgrupos: commits de la rama principal, merge requests, revisiones, incidencias y pipelines. No hay cifras por lenguaje.

Una revisión es una aprobación, una petición de cambios o un comentario, en un merge request, de una persona distinta de su autora. Los comentarios de una persona en un mismo merge request el mismo día cuentan como una revisión; los bots no se cuentan. Su lectura requiere una petición por cada merge request. Cuando las notas de un merge request no se pueden leer, se cuentan los revisores asignados, con la fecha de creación del merge request, y el registro de la compilación lo indica.

## Cuentas

Los commits llevan nombre y correo, pero no usuario. Cada commit se asigna por el primero de estos datos que corresponda:

1. Una dirección de correo incluida en los `aliases` de una persona.
2. Una dirección privada de commit de la instancia (`users.noreply.` seguido del servidor).
3. La dirección de correo de un miembro, cuando GitLab la proporciona.
4. Un nombre incluido en los `aliases` de una persona, o el nombre de la persona.
5. Un nombre o usuario que pertenezca a un único miembro.

La parte de una dirección anterior a `@` nunca se usa por sí sola. Un nombre compartido por varias cuentas no se asigna, y el registro de la compilación pide añadir la dirección de correo a `aliases`.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: gitlab, host: gitlab.example.com, login: ana.perez }
```

## Inicio de sesión

El inicio de sesión usa PKCE y no necesita servicio. Véase [Configuración del inicio de sesión](page:reference/sign-in-configuration).
