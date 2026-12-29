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

Los proyectos de cada grupo de `groups`, incluidos los subgrupos: commits, merge requests, revisiones, incidencias y pipelines. No hay cifras por lenguaje.

## Cuentas

Los commits llevan nombre y correo, pero no usuario. Se asocian con los miembros del proyecto y con los `aliases` de cada persona.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: gitlab, host: gitlab.example.com, login: ana.perez }
```

## Inicio de sesión

El inicio de sesión usa PKCE y no necesita servicio. Véase [Configuración del inicio de sesión](page:reference/sign-in-configuration).
