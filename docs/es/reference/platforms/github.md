---
title: "GitHub"
summary: "Lectura de organizaciones y usuarios de GitHub, incluido GitHub Enterprise Server: credenciales, permisos, cuentas e inicio de sesión."
order: 10
---

## Fuente

```yaml
sources:
  - type: github
    org: my-organization
    token_env: GITHUB_TOKEN
```

| Campo | Obligatorio | Significado |
|---|---|---|
| `org` | Sí | Organización (o usuario). |
| `host` | No | Nombre del servidor, sin esquema ni ruta, por ejemplo git.example.com. |
| `token_env` | No | Nombre de la variable de entorno que contiene el token de solo lectura. Por defecto: `GITHUB_TOKEN`. |
| `repos` | No | Qué repositorios se leen: include, exclude (patrones con *), archived y forks. |

## Permisos mínimos

- `Contents: Read`
- `Pull requests: Read`
- `Issues: Read`
- `Metadata: Read`

## Credenciales

Use una GitHub App o un token de grano fino con los permisos de la tabla anterior. Los pasos están en [Credenciales](page:guides/developers/credentials). Para GitHub Enterprise Server indique en `host` el nombre del servidor y un token en `token_env`: las variables de la GitHub App solo se aplican a github.com.

## Qué se lee

Los repositorios de la organización o del usuario de `org`: commits de la rama principal, pull requests con todas sus revisiones e incidencias. Las líneas de cada lenguaje son estimadas. Todos los permisos de la tabla anterior son de solo lectura. Los pipelines de GitHub no se leen.

## Cuentas

Las cuentas se reconocen por nombre de usuario. Una cuenta de GitHub Enterprise Server lleva además su `host`.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: github, login: ana-dev }
```

## Inicio de sesión

El inicio de sesión funciona con github.com a través del [servicio de inicio de sesión](page:reference/sign-in-service). Véase [Configuración del inicio de sesión](page:reference/sign-in-configuration).
