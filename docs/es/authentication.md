# Inicio de sesión

Los visitantes pueden iniciar sesión con GitHub o con GitLab. Iniciar sesión identifica a la persona, abre su propio Wrapped y, para quienes figuran en `admins`, habilita la zona de administración. Es opcional: un sitio sin sección `auth` no tiene inicio de sesión y funciona como antes.

## Qué hace el inicio de sesión

- Indica al sitio quién es el visitante, por su nombre de usuario en GitHub o en una instancia de GitLab. El sitio lo compara con las cuentas de cada persona (véase [Personas y cuentas](configuration.md#personas-y-cuentas)).
- En una instancia pública, abre el Wrapped del visitante y le permite añadir los datos que la compilación pública no contiene.
- En una instancia cifrada, entrega la clave personal del visitante, de modo que no necesita un enlace personal.
- Concede el rol de administración a los usuarios incluidos en `admins`.

## Permisos solicitados

El sitio solicita el mínimo:

| Permiso | Cuándo | Para qué |
|---|---|---|
| `read:user` | Siempre (GitHub) | Leer el nombre de usuario. |
| `read_user` | Siempre (GitLab) | Leer el nombre de usuario. |
| `repo` | Solo si la persona decide incluir repositorios privados | Leer las contribuciones a repositorios privados, en el navegador. |

El token de acceso se conserva en la memoria de la pestaña o en el almacenamiento de sesión de la pestaña. El sitio no lo escribe nunca en disco, no se envía a ningún servidor distinto de GitHub, GitLab y el servicio de inicio de sesión descrito más abajo, y desaparece al cerrar la pestaña o al cerrar la sesión.

## Configuraciones

Hay tres configuraciones. Elija la que corresponda a su instancia.

### Instancia pública con OAuth

Para una instancia cuyos datos se publican sin cifrar.

- **GitHub** necesita una OAuth App y un pequeño servicio de inicio de sesión (un Worker de Cloudflare) que guarda el secreto de la aplicación e intercambia el código de autorización por un token. El secreto no puede estar en el navegador.
- **GitLab** no necesita servicio: el navegador usa el flujo de código de autorización con PKCE, que no tiene secreto.

```yaml
auth:
  github: { client_id: Iv1.xxxx, proxy: https://wrapped-auth.example.workers.dev }
  gitlab:
    - { host: gitlab.example.com, client_id: abc }
admins: [usuario-github, otro-usuario]
```

`client_id` es el identificador público de cada aplicación y `proxy` es la dirección del servicio de inicio de sesión. Nada de este bloque es secreto y todo se escribe en el archivo público `data/config.json`.

### Instancia cifrada con el servicio de claves

Para una instancia con `encrypt: true`. Los datos de cada persona están cifrados con una clave personal. Tras iniciar sesión, el servicio comprueba con el proveedor quién es el visitante y devuelve el archivo y la clave de esa persona, y de nadie más.

```yaml
encrypt: true
auth:
  github: { client_id: Iv1.xxxx, proxy: https://wrapped-auth.example.workers.dev }
  gitlab: [{ host: gitlab.example.com, client_id: abc }]
  key_proxy: https://wrapped-auth.example.workers.dev
admins: [usuario-github]
```

Para que el servicio conozca cada clave, la compilación escribe, junto a las claves personales, un archivo con las cuentas de todas las personas:

```sh
WRAPPED_MASTER_KEY=<43 caracteres en base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

Esto escribe además `.wrapped/worker-accounts.json`: un mapa de `github:<usuario>` o `gitlab:<instancia>:<usuario>` (en minúsculas) a `{ file, key, admin }`. Se guarda en el servicio como el secreto `ACCOUNTS` y no se publica nunca, igual que `keys.json`. Vuelva a compilar y actualice el secreto cuando cambie la clave maestra o se añadan personas. Los enlaces personales siguen funcionando como alternativa.

### Sin inicio de sesión

Omita `auth`. El sitio funciona como antes: los datos públicos son visibles para todos y los datos privados pueden cargarse con un token que la persona pega (véase [Privacidad y acceso](privacy-and-access.md)).

## Preparar el servicio y las aplicaciones

La guía paso a paso explica cómo crear la OAuth App de GitHub, la aplicación de GitLab y el token de Cloudflare, y cómo desplegar el servicio con Docker sin instalar nada en el equipo. Está en la carpeta [`auth/worker`](https://github.com/didactika/git-wrapped/tree/main/auth/worker) del repositorio.

## Administradores

`admins` enumera los usuarios (de GitHub o GitLab) que reciben el rol de administración al iniciar sesión. En una instancia cifrada, el rol forma parte de cada entrada de `worker-accounts.json`. La lista es pública, porque los nombres de usuario de GitHub y GitLab son públicos.
