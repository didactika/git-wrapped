---
title: "Bitbucket Cloud"
summary: "Lectura de un espacio de trabajo de Bitbucket Cloud: credenciales, permisos, cuentas e inicio de sesión."
order: 30
---

## Fuente

```yaml
sources:
  - type: bitbucket
    workspace: my-workspace
    token_env: BITBUCKET_TOKEN
```

| Campo | Obligatorio | Significado |
|---|---|---|
| `workspace` | Sí | Identificador del espacio de trabajo. |
| `token_env` | No | Nombre de la variable de entorno que contiene el token de solo lectura. Por defecto: `BITBUCKET_TOKEN`. |
| `user_env` | No | Nombre de la variable de entorno con el nombre de usuario, cuando la credencial es usuario y contraseña. No tiene valor por defecto: sin él, se usa solo el token. |
| `line_stats` | No | Lee las líneas de cada commit (una petición más por commit). Sin ello, las líneas quedan en cero. Por defecto: `true`. |
| `repos` | No | Qué repositorios se leen: include, exclude (patrones con *), archived y forks. |

## Permisos mínimos

- `Repositories: Read`
- `Pull requests: Read`
- `Issues: Read`
- `Pipelines: Read` (opcional)

## Credenciales

Use una de estas opciones:

- un token de acceso de espacio de trabajo o de repositorio con los permisos de la tabla anterior, en `BITBUCKET_TOKEN`; o
- un token de API de Atlassian en `BITBUCKET_TOKEN` y el correo de la cuenta en la variable que indica `user_env`.

## Qué se lee

Los repositorios de `workspace`: commits de la rama principal, pull requests, revisiones, incidencias y pipelines. Con `line_stats: true` una petición por commit lee sus líneas exactas; con `false` las líneas quedan en cero. Los commits cuyo autor no tiene cuenta de Bitbucket no se asignan a nadie.

## Cuentas

El `login` es el `account_id` de la cuenta de Atlassian. El apodo (nickname) no es un identificador, porque cada persona lo elige y varias cuentas pueden compartirlo; el sitio muestra el nombre visible de la cuenta.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: bitbucket, login: "557058:c0b72ad0-1cb5-4018-9cdc-0cde8492c443" }
```

Para conocer el `account_id` de una persona, use una de estas opciones:

- la persona inicia sesión en Bitbucket y abre `https://api.bitbucket.org/2.0/user`;
- quien administra el espacio de trabajo solicita `https://api.bitbucket.org/2.0/workspaces/su-espacio/members`;
- el registro de la compilación enumera, por cada cuenta de Bitbucket con actividad y sin persona configurada, su nombre visible y su `account_id`.

## Inicio de sesión

1. En la configuración del espacio de trabajo, añada un consumidor OAuth con la dirección del sitio, con barra final, como dirección de retorno y el permiso **Account: Read**.
2. Entregue al servicio `BITBUCKET_CLIENT_ID` y el secreto `BITBUCKET_CLIENT_SECRET`.
3. Añada el proveedor:

```yaml
auth:
  providers:
    - { type: bitbucket, client_id: su-clave-de-consumidor, proxy: https://wrapped.example.org }
```

Bitbucket Cloud no dispone de PKCE: el servicio de inicio de sesión guarda el secreto y hace el canje.
