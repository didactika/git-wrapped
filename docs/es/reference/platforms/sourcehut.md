---
title: "SourceHut"
summary: "Lectura de los repositorios de usuarios de SourceHut: credenciales, permisos y cuentas."
order: 100
---

## Fuente

```yaml
sources:
  - type: sourcehut
    users: ["~my-user"]
    token_env: SOURCEHUT_TOKEN
```

| Campo | Obligatorio | Significado |
|---|---|---|
| `users` | Sí | Usuarios, con el prefijo ~. |
| `host` | No | Nombre del servidor, sin esquema ni ruta, por ejemplo git.example.com. Por defecto: `sr.ht`. |
| `token_env` | No | Nombre de la variable de entorno que contiene el token de solo lectura. Por defecto: `SOURCEHUT_TOKEN`. |
| `repos` | No | Qué repositorios se leen: include, exclude (patrones con *), archived y forks. |

## Permisos mínimos

- `git.sr.ht: PROFILE (read)`
- `git.sr.ht: REPOSITORIES (read)`
- `git.sr.ht: OBJECTS (read)`

## Credenciales

Cree un token de acceso personal de git.sr.ht con los permisos de lectura de la tabla anterior y guárdelo en `SOURCEHUT_TOKEN`.

## Qué se lee

Los repositorios de cada usuario de `users`: commits con líneas y lenguajes exactos. SourceHut no tiene pull requests; los parches enviados por lista de correo no se leen. Con `visibility: public` solo se leen los repositorios públicos.

## Cuentas

Los commits llevan nombre y correo. Añádalos a los `aliases` de la persona; un commit que no coincide con ningún alias se cuenta como una cuenta `git` de su correo.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: sourcehut, login: "~ana" }
    aliases: [ana@example.com]
```

## Inicio de sesión

SourceHut no se ofrece como inicio de sesión. En una instancia cifrada, las personas entran con su enlace personal.
