---
title: "Bitbucket Server / Data Center"
summary: "Lectura de proyectos de Bitbucket Server o Data Center: credenciales, permisos y cuentas."
order: 40
---

## Fuente

```yaml
sources:
  - type: bitbucket-server
    host: bitbucket.example.com
    projects: [PRJ]
    token_env: BITBUCKET_SERVER_TOKEN
```

| Campo | Obligatorio | Significado |
|---|---|---|
| `host` | Sí | Nombre del servidor, sin esquema ni ruta, por ejemplo git.example.com. |
| `context_path` | No | Ruta de la aplicación cuando no está en la raíz, por ejemplo /bitbucket. |
| `projects` | Sí | Claves de proyecto (PRJ) o proyectos personales (~usuario). |
| `token_env` | No | Nombre de la variable de entorno que contiene el token de solo lectura. Por defecto: `BITBUCKET_SERVER_TOKEN`. |
| `insecure` | No | Permite http en un servidor local (localhost, 127.0.0.1) para pruebas. Nunca en una red. Por defecto: `false`. |
| `repos` | No | Qué repositorios se leen: include, exclude (patrones con *), archived y forks. |

## Permisos mínimos

- `Project: Read`
- `Repository: Read`

## Credenciales

Cree un token de acceso HTTP (personal, de proyecto o de repositorio) con permiso de lectura y guárdelo en `BITBUCKET_SERVER_TOKEN`.

## Qué se lee

Los repositorios de cada proyecto de `projects`: commits, pull requests y revisiones. No se leen líneas, lenguajes, incidencias ni pipelines. Con `visibility: public` solo se leen los repositorios públicos. Una revisión lleva la fecha de la última actualización del pull request.

## Cuentas

El `login` es el identificador de usuario (slug). Las cuentas necesitan `host`.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: bitbucket-server, host: bitbucket.example.com, login: ana }
```

## Inicio de sesión

Bitbucket Server / Data Center no se ofrece como inicio de sesión. En una instancia cifrada, las personas entran con su enlace personal.
