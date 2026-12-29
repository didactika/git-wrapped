---
title: "Gerrit"
summary: "Lectura de un servidor Gerrit: credenciales, permisos y cuentas."
order: 110
---

## Fuente

```yaml
sources:
  - type: gerrit
    host: gerrit.example.com
    user_env: GERRIT_USER
    token_env: GERRIT_TOKEN
```

| Campo | Obligatorio | Significado |
|---|---|---|
| `host` | Sí | Nombre del servidor, sin esquema ni ruta, por ejemplo git.example.com. |
| `context_path` | No | Ruta de Gerrit cuando no está en la raíz, por ejemplo /r. |
| `user_env` | No | Nombre de la variable de entorno con el nombre de usuario, cuando la credencial es usuario y contraseña. Por defecto: `GERRIT_USER`. |
| `token_env` | No | Nombre de la variable de entorno que contiene el token de solo lectura. Por defecto: `GERRIT_TOKEN`. |
| `insecure` | No | Permite http en un servidor local (localhost, 127.0.0.1) para pruebas. Nunca en una red. Por defecto: `false`. |
| `repos` | No | Qué repositorios se leen: include, exclude (patrones con *), archived y forks. |

## Permisos mínimos

- Permiso Read sobre `refs/*` de los proyectos
- Contraseña HTTP de un usuario que pueda ver los cambios

## Credenciales

En **Settings**, **HTTP Credentials**, genere una contraseña. Guarde el nombre de usuario en `GERRIT_USER` y la contraseña en `GERRIT_TOKEN`.

## Qué se lee

Todos los proyectos que el usuario puede ver: los cambios cuentan como pull requests, los votos de Code-Review como revisiones y la revisión actual de cada cambio integrado como un commit, con líneas exactas. Con `visibility: public` solo se leen los proyectos que pueden leerse sin iniciar sesión.

## Cuentas

El `login` es el nombre de usuario de la cuenta; en una cuenta sin nombre de usuario, su número de cuenta. Las cuentas necesitan `host`.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: gerrit, host: gerrit.example.com, login: ana }
```

## Inicio de sesión

Gerrit no se ofrece como inicio de sesión. En una instancia cifrada, las personas entran con su enlace personal.
