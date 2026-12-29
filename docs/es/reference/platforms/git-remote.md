---
title: "Git (dirección remota)"
summary: "Lectura de cualquier repositorio por su dirección https o ssh: credenciales, seguridad y cuentas."
order: 130
---

## Fuente

```yaml
sources:
  - type: git-remote
    url: https://git.example.com/team/app.git
    token_env: REPO_TOKEN
```

| Campo | Obligatorio | Significado |
|---|---|---|
| `url` | Sí | Dirección https://, ssh:// o git@host:ruta del repositorio, sin credenciales. |
| `name` | No | Nombre con el que se muestra el repositorio. |
| `branch` | No | Rama que se lee. Por defecto, la que marca el servidor. |
| `depth` | No | Lee solo los últimos N commits. |
| `token_env` | No | Nombre de la variable de entorno que contiene el token (https). Sin ella, el repositorio se lee sin credenciales. |
| `token_user` | No | Nombre de usuario que acompaña al token, para los servidores que piden uno concreto (por ejemplo oauth2). Por defecto: `x-access-token`. |
| `ssh_key_env` | No | Variable de entorno con la clave de despliegue privada (ssh). |
| `known_hosts_env` | No | Variable de entorno con la línea known_hosts del servidor (obligatoria con ssh). |

## Permisos mínimos

- Acceso de lectura al repositorio (token o clave de despliegue de solo lectura)

## Credenciales

- **https**: indique en `token_env` la variable que contiene un token de solo lectura; `token_user` cambia el nombre de usuario que lo acompaña.
- **ssh**: indique en `ssh_key_env` la variable con una clave de despliegue de solo lectura y en `known_hosts_env` la que contiene la línea `known_hosts` del servidor. El servidor siempre se verifica.

## Qué se lee

El repositorio se clona en una carpeta temporal, se lee su historial y la carpeta se borra. Los commits tienen líneas y lenguajes exactos.

## Cuentas

Los autores se identifican por su correo, que nunca se publica.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: git, login: ana@example.com }
```

## Seguridad

- El clonado no ejecuta hooks, no usa plantillas ni submódulos y no sigue redirecciones.
- Se ignora la configuración de git de la máquina y del usuario.
- Solo se admiten https y ssh; http y git funcionan con `insecure: true` únicamente en `localhost`.
- La dirección no puede llevar usuario ni contraseña, y se rechazan las direcciones o nombres de rama que empiezan como una opción.
- El token viaja en una cabecera HTTP definida por el entorno: no está en la línea de órdenes, en los registros ni en los mensajes de error.

## Inicio de sesión

Git (remote URL) no se ofrece como inicio de sesión. En una instancia cifrada, las personas entran con su enlace personal.
