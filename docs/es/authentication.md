# Inicio de sesión

Los visitantes pueden iniciar sesión con GitHub o con GitLab. Iniciar sesión identifica a la persona, abre su propio Wrapped y, para quienes figuran en `admins`, habilita la zona de administración. Es opcional: un sitio sin sección `auth` no tiene inicio de sesión y funciona como antes.

## Qué hace el inicio de sesión

- Indica al sitio quién es el visitante, por su nombre de usuario en GitHub o en una instancia de GitLab. El sitio lo compara con las cuentas de cada persona (véase [Personas y cuentas](configuration.md#personas-y-cuentas)).
- En una instancia pública, abre el Wrapped del visitante y le permite añadir los datos que la compilación pública no contiene.
- En una instancia cifrada, entrega la clave personal del visitante, de modo que no necesita un enlace personal.
- Concede el rol de administración a los usuarios incluidos en `admins`.

Solo se ofrecen los proveedores de `auth.providers`, en el orden configurado, y solo ellos se publican en `data/config.json`.

## Permisos

- **GitHub**: el inicio de sesión usa una GitHub App (véase [Credenciales](credentials.md)). El token no tiene ámbitos: puede leer aquello donde la App está instalada y que la persona puede ver, con los permisos de solo lectura de la App.
- **GitLab**: solo el ámbito `read_user`.

El token de acceso se conserva en la memoria de la pestaña o en el almacenamiento de sesión de la pestaña. El sitio no lo escribe nunca en disco, no se envía a ningún servidor distinto de GitHub, GitLab y el servicio de inicio de sesión descrito más abajo, y desaparece al cerrar la pestaña o al cerrar la sesión.

## Proveedores

```yaml
auth:
  providers:
    - { type: github, label: GitHub, client_id: Iv23xxxx, proxy: https://wrapped.example.org }
    - { type: gitlab, label: GitLab de la empresa, host: gitlab.example.com, client_id: abc, order: 2 }
    - { type: gitlab, host: gitlab.com, client_id: def, visible: false }
admins: [usuario-github, otro-usuario]
```

| Campo | Significado |
|---|---|
| `type` | `github` o `gitlab`. |
| `label` | Texto del botón. Por defecto: `GitHub`, o la dirección de la instancia de GitLab. |
| `host` | Solo GitLab, incluidas las instancias autoalojadas. Por defecto: `gitlab.com`. GitHub no lo admite. |
| `client_id` | Identificador público de la aplicación en ese proveedor. Obligatorio. |
| `proxy` | Solo GitHub, obligatorio: dirección del servicio de inicio de sesión que intercambia el código por un token. GitLab no lo admite: usa PKCE y no guarda ningún secreto. |
| `order` | Posición del botón, de menor a mayor. Por defecto: el orden de la lista. |
| `visible` | `false` mantiene el proveedor configurado pero no lo ofrece ni lo publica. Por defecto: `true`. |

Los campos desconocidos, los proveedores repetidos y las direcciones no válidas detienen la compilación con un mensaje que indica el campo, por ejemplo `auth.providers.0.proxy: es obligatorio con GitHub`. Las formas abreviadas anteriores `auth.github` y `auth.gitlab` siguen funcionando y equivalen a elementos de `providers`.

Nada de este bloque es secreto y todo se escribe en el archivo público `data/config.json`.

## Configuraciones

### Instancia pública

Para una instancia cuyos datos se publican sin cifrar. **GitHub** necesita una GitHub App y el servicio de inicio de sesión, que guarda el secreto de cliente e intercambia el código de autorización por un token; el secreto no puede estar en el navegador. **GitLab** no necesita servicio: el navegador usa el flujo de código de autorización con PKCE.

### Instancia cifrada con el servicio de claves

Para una instancia con `encrypt: true`. Los datos de cada persona están cifrados con una clave personal. Tras iniciar sesión, el servicio comprueba con el proveedor quién es el visitante y devuelve el archivo y la clave de esa persona, y de nadie más. Con GitHub, el servicio solo acepta tokens emitidos a la GitHub App cuyo Client ID y client secret conoce (`GITHUB_CLIENT_ID` y `GITHUB_CLIENT_SECRET`) y rechaza con `401` cualquier otro token. Añada la dirección del servicio como `key_proxy`:

```yaml
encrypt: true
auth:
  providers:
    - { type: github, client_id: Iv23xxxx, proxy: https://wrapped.example.org }
  key_proxy: https://wrapped.example.org
admins: [usuario-github]
```

Para que el servicio conozca cada clave, la compilación escribe, junto a las claves personales, un archivo con las cuentas de todas las personas:

```sh
WRAPPED_MASTER_KEY=<43 caracteres en base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

Esto escribe además `.wrapped/worker-accounts.json`: un mapa de `github:<usuario>` o `gitlab:<instancia>:<usuario>` (en minúsculas) a `{ file, key, admin }`. El servicio lo lee como el secreto `ACCOUNTS`. No se publica nunca, igual que `keys.json`. Vuelva a compilar y actualice el secreto cuando cambie la clave maestra o se añadan personas. Los enlaces personales siguen funcionando como alternativa.

### Sin inicio de sesión

Omita `auth`. El sitio funciona como antes: los datos públicos son visibles para todos y los datos privados pueden cargarse con un token que la persona pega (véase [Privacidad y acceso](privacy-and-access.md)).

## El servicio de inicio de sesión

Es un único código con dos formas de ejecutarlo: como Worker de Cloudflare o como contenedor pequeño (un servidor Node con usuario sin privilegios, sistema de archivos de solo lectura y comprobación de salud). No almacena nada, no registra ningún token, acepta solo los orígenes que usted indique, limita el ritmo por dirección y responde con cabeceras de seguridad. Los pasos de despliegue, las variables y las medidas de seguridad están en [Despliegue autoalojado](deployment.md); los pasos para Cloudflare están en la carpeta [`auth/worker`](https://github.com/didactika/git-wrapped/tree/main/auth/worker) del repositorio.

## Administradores

`admins` enumera los usuarios (de GitHub o GitLab) que reciben el rol de administración al iniciar sesión. En una instancia cifrada, el rol forma parte de cada entrada de `worker-accounts.json`. La lista es pública, porque los nombres de usuario de GitHub y GitLab son públicos.
