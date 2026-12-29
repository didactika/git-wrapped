---
title: "Forgejo"
summary: "Lectura de organizaciones y usuarios de Forgejo: credenciales, permisos, cuentas e inicio de sesión."
order: 60
---

## Fuente

```yaml
sources:
  - type: forgejo
    host: git.example.com
    owners: [my-organization]
    token_env: FORGEJO_TOKEN
```

| Campo | Obligatorio | Significado |
|---|---|---|
| `host` | Sí | Nombre del servidor, sin esquema ni ruta, por ejemplo git.example.com. |
| `owners` | Sí | Organizaciones o usuarios. |
| `token_env` | No | Nombre de la variable de entorno que contiene el token de solo lectura. Por defecto: `FORGEJO_TOKEN`. |
| `insecure` | No | Permite http en un servidor local (localhost, 127.0.0.1) para pruebas. Nunca en una red. Por defecto: `false`. |
| `repos` | No | Qué repositorios se leen: include, exclude (patrones con *), archived y forks. |

## Permisos mínimos

- `read:repository`
- `read:organization`
- `read:user`
- `read:issue`

## Credenciales

1. En Forgejo, abra **Configuración**, **Aplicaciones**, **Generar nuevo token**, con un usuario que pueda leer los repositorios.
2. Conceda los cuatro ámbitos de lectura de la tabla anterior.
3. Guarde el token en la variable que indica `token_env` (por defecto, `FORGEJO_TOKEN`).

## Qué se lee

Los repositorios de cada nombre de `owners`: commits con sus líneas, pull requests con sus revisiones e incidencias. Las líneas de cada lenguaje se estiman a partir de los archivos de cada commit. Los repositorios vacíos se omiten; los archivados, las bifurcaciones y los privados solo se leen cuando la configuración lo pide (`repos.archived`, `repos.forks`, `visibility: all`).

## Cuentas

Las cuentas se reconocen por nombre de usuario y servidor. Gitea, Forgejo y Codeberg comparten un mismo tipo de cuenta.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: forgejo, host: forge.example.org, login: ana }
```

## Inicio de sesión

1. Cree una aplicación OAuth2 (**Configuración**, **Aplicaciones**) con la dirección del sitio, con barra final, como dirección de redirección. Desmarque **Cliente confidencial**: el inicio de sesión usa PKCE y ningún secreto.
2. Añada el proveedor:

```yaml
auth:
  providers:
    - { type: forgejo, host: forge.example.org, client_id: su-client-id }
```

Sin `proxy`, el propio navegador canjea el código con el servidor, que debe entonces permitir la dirección del sitio en su configuración de CORS. Con `proxy`, el canje lo hace el [servicio de inicio de sesión](page:reference/sign-in-service); incluya el servidor en `GITEA_HOSTS`. Una instancia cifrada usa siempre el servicio y necesita el servidor escrito con su identificador de cliente (`GITEA_HOSTS=forge.example.org=su-client-id`), de modo que solo se entregan claves para los inicios de sesión de esa aplicación.
