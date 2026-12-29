---
title: "Gogs"
summary: "Lectura de organizaciones y usuarios de Gogs: credenciales, permisos y cuentas."
order: 80
---

## Fuente

```yaml
sources:
  - type: gogs
    host: gogs.example.com
    owners: [my-team]
    token_env: GOGS_TOKEN
```

| Campo | Obligatorio | Significado |
|---|---|---|
| `host` | Sí | Nombre del servidor, sin esquema ni ruta, por ejemplo git.example.com. |
| `owners` | Sí | Organizaciones o usuarios. |
| `token_env` | No | Nombre de la variable de entorno que contiene el token de solo lectura. Por defecto: `GOGS_TOKEN`. |
| `depth` | No | Limita cada clonado a los últimos N commits. |
| `insecure` | No | Permite http en un servidor local (localhost, 127.0.0.1) para pruebas. Nunca en una red. Por defecto: `false`. |
| `repos` | No | Qué repositorios se leen: include, exclude (patrones con *), archived y forks. |

## Permisos mínimos

- Token de acceso de un usuario que pueda leer los repositorios

## Credenciales

Cree un token de acceso en **Your Settings**, **Applications**, y guárdelo en `GOGS_TOKEN`.

## Qué se lee

La API de Gogs enumera los repositorios de `owners` y cada uno se clona para leer sus commits, con líneas y lenguajes exactos, y después se borra. `depth` limita cada clonado. La máquina que compila el sitio necesita git. No se leen pull requests, revisiones ni incidencias.

## Cuentas

Los commits se identifican por el correo de su autor, por lo que la cuenta de una persona es una cuenta `git`. El correo no se publica.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: git, login: ana@example.com }
```

## Inicio de sesión

Gogs no se ofrece como inicio de sesión. En una instancia cifrada, las personas entran con su enlace personal.
