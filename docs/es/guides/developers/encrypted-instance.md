---
title: "Instancia cifrada"
summary: "Publique datos privados cifrados, con una clave para cada persona, y entregue las claves mediante enlaces personales o el servicio de inicio de sesión."
order: 30
---

Con `encrypt: true`, los datos de cada persona se cifran con AES-GCM usando una clave derivada de un secreto maestro y de su identificador. El sitio publica solo texto cifrado, con nombres de archivo que no revelan a quién pertenecen, y ninguna lista de personas. Úselo cuando los datos no deban poder leerse por quien tenga acceso al sitio.

## 1. Cree el secreto maestro

El secreto maestro tiene 43 caracteres o más en base64url (al menos 256 bits). Guárdelo como un secreto de su entorno de compilación:

```sh
WRAPPED_MASTER_KEY=<43 caracteres en base64url>
```

Créelo una sola vez, por ejemplo con `node -p "require('crypto').randomBytes(32).toString('base64url')"`. Sin él se genera en cada compilación un secreto aleatorio nuevo, que no se guarda en ningún sitio, y todas las claves anteriores dejan de funcionar. Un valor más corto detiene la compilación. La Action de git-wrapped y la sincronización autoalojada no compilan una instancia cifrada sin él.

## 2. Compile con un archivo de claves

```sh
WRAPPED_MASTER_KEY=<43 caracteres en base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

`--keys-out` debe estar fuera de la carpeta del sitio, o la compilación se detiene. Escribe dos archivos, uno junto al otro:

| Archivo | Contiene | Se usa para |
|---|---|---|
| `keys.json` | Para cada persona, su archivo, su clave y su enlace personal (`#u=<archivo>&k=<clave>`) | Distribuir enlaces personales |
| `worker-accounts.json` | Un mapa de la cuenta (`github:<login>`, `gitlab:<host>:<login>`, `gitea:<host>:<login>`, `bitbucket:bitbucket.org:<account_id>` o `azure-devops:<tenant>:<subject>`, en minúsculas) a `{ file, key, admin, id }`; una persona administradora sin Wrapped tiene `{ admin: true, id }` | El secreto `ACCOUNTS` del servicio de inicio de sesión |
| `worker-secrets.json` | El mismo mapa repartido en partes de 4500 bytes como máximo: `ACCOUNTS_1` … `ACCOUNTS_<n>` y su número, `ACCOUNTS_PARTS` | Los secretos de un Worker de Cloudflare |

Solo el propietario de cada archivo puede leerlo. Ninguno contiene el secreto maestro. No los publique nunca y manténgalos fuera del repositorio.

### Identificadores numéricos

Un nombre de usuario de GitHub, GitLab, Gitea, Forgejo o Codeberg puede cambiarse y después registrarlo otra persona. En esas cuentas el archivo contiene además el identificador numérico, `id`, y el servicio de inicio de sesión solo entrega la clave cuando quien inicia sesión tiene ese identificador.

La compilación se lo pide al proveedor, con una petición por cuenta como máximo y con el token de la fuente del mismo servidor cuando la hay; con una GitHub App, un solo token sirve para toda la compilación. Los límites de uso y los fallos pasajeros se esperan y se reintentan, como en la recolección. Escríbalo en la cuenta para que sea el mismo en todas las compilaciones:

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: github, login: ana-dev, id: 1234567 }
```

- Cuando el proveedor da para un nombre de usuario otro identificador distinto del escrito, la cuenta queda fuera de `worker-accounts.json`, no se adopta el nuevo identificador y el registro de la compilación nombra la cuenta.
- Cuando el proveedor no encuentra el nombre de usuario, la cuenta también queda fuera: no se entrega ninguna clave solo por un nombre de usuario. El registro de la compilación nombra la cuenta.
- Cuando el proveedor sigue fallando después de los reintentos y la cuenta no tiene `id`, la compilación de una instancia cifrada con `--keys-out` y `auth.key_proxy` se detiene, no pregunta nada más a ese servidor y no escribe el archivo de cuentas: un archivo al que le falten personas las dejaría sin acceso. Vuelva a compilar, compruebe el token de la plataforma o escriba `id` en la cuenta.
- Sin `auth.key_proxy` ningún servicio usa el archivo de cuentas, así que la compilación no espera a que se reponga un límite de uso: continúa sin las cuentas por las que no ha podido preguntar y lo indica en un solo aviso.
- Sin `id`, cada compilación toma el identificador de quien tiene en ese momento el nombre de usuario. El registro de la compilación indica cuántas cuentas están en ese caso.

## 3. Entregue las claves

Hay dos formas, y pueden usarse juntas.

- **Enlaces personales.** Envíe a cada persona su enlace de forma privada. La persona lo pega en la ventana de **Entrar con enlace personal** o lo abre. Quien tenga el enlace puede abrir el archivo de esa persona. Para revocar todos los enlaces, compile con un secreto maestro nuevo.
- **Sin enlaces personales.** Con `personal_links: false` no se escribe ningún enlace y el servicio de inicio de sesión es la única forma de entregar las claves: consulte [Desactivar los enlaces personales](page:guides/administrators/configure-sign-in).
- **Inicio de sesión con el servicio de claves.** Ejecute el [servicio de inicio de sesión](page:reference/sign-in-service) con `ACCOUNTS` establecido al contenido de `worker-accounts.json`, añada su dirección como `key_proxy` y los proveedores de acceso a la configuración (véase [Configuración del inicio de sesión](page:reference/sign-in-configuration)). Tras iniciar sesión, el servicio comprueba la cuenta con el proveedor y devuelve el archivo y la clave de esa persona, y de nadie más.

Compile de nuevo y actualice el secreto siempre que cambie la clave maestra, se añadan personas o una cuenta cambie de nombre de usuario.

## En GitHub Actions

Entregue el secreto maestro al paso de la Action como variable de entorno; sin él, la Action se detiene y no compila nada.

```yaml
      - uses: didactika/git-wrapped@v1.0.0
        env:
          WRAPPED_MASTER_KEY: ${{ secrets.WRAPPED_MASTER_KEY }}
```

`keys.json`, `worker-accounts.json` y `worker-secrets.json` contienen la clave de cada persona: quien los obtenga puede abrir todos los archivos. Un archivo subido como artefacto de un flujo de trabajo lo puede descargar **toda persona con acceso de lectura al repositorio**; en un repositorio público, cualquier persona que haya iniciado sesión en GitHub. Permanece disponible hasta que termina su plazo de conservación.

La forma más segura es no subir estos archivos y entregar las claves mediante el [servicio de inicio de sesión](page:reference/sign-in-service): en el mismo trabajo, después de compilar, cargue las cuentas en el servicio y deje que la máquina de ejecución descarte los archivos. Con el Worker de Cloudflare, `wrangler secret bulk worker-secrets.json` guarda todas las partes en una sola versión; un contenedor lee `worker-accounts.json` como `ACCOUNTS`.

Si necesita descargar los enlaces personales, use un repositorio privado con el acceso de lectura limitado a las personas que puedan ver todos los Wrapped, indique `retention-days: 1` en el paso de subida, cifre el archivo antes de subirlo y elimine el artefacto en cuanto lo tenga.

## Con la sincronización autoalojada

La sincronización no publica un sitio cifrado sin una clave maestra fija, y escribe ambos archivos en un volumen privado. Los pasos para Docker Compose, Kubernetes y Helm están en [Despliegue autoalojado](page:guides/developers/self-hosted-deployment#instancias-cifradas).

## Personas administradoras

Un sitio cifrado no publica nombres, así que el rol lo da el servicio de inicio de sesión: defina `key_proxy`, añada los usuarios a `admins` y cargue las cuentas en el servicio. Sin `key_proxy` nadie puede entrar en el área de administración, salvo que `admin_by_link` esté activado (véase [Administrar con un enlace personal](page:guides/administrators/configure-sign-in)), y el registro de la compilación lo indica.

El rol pertenece a cada cuenta escrita: las demás cuentas de la misma persona reciben su clave sin él. Quien administra no necesita tener un Wrapped: `worker-accounts.json` da a esa cuenta un archivo y una clave propios, que solo abren la administración. Cargue el nuevo `worker-accounts.json` en el servicio después de actualizar; con uno anterior, esa cuenta recibe un aviso al iniciar sesión. Si un usuario no pertenece a ninguna persona de los datos, la cuenta se toma de `admins` y de los proveedores de inicio de sesión. Quien administra con Azure DevOps debe figurar en `people` con `tenant` y `subject`. Para fijar el identificador de quien administra, escriba la cuenta en `people` con `id`. El registro de la compilación nombra cada entrada de `admins` cuya cuenta no se puede determinar.

## Qué muestra el área de administración

El panel, la lista de personas y las vistas previas muestran lo mismo que en una instancia abierta. La compilación escribe lo necesario en `data/admin/`, cifrado de modo que solo lo abre quien administra, junto con el texto de los archivos de configuración y de reglas; el área se dibuja una vez descifrado ese archivo. Estas cifras son las de la última publicación.

Sin una sesión de GitHub, los cambios hechos en la administración no pueden abrir un pull request ni iniciar una sincronización: copie o descargue el archivo resultante en el repositorio e inicie la ejecución desde el repositorio.

## Qué muestra el área de administración

En una instancia cifrada, el panel y la lista de personas no tienen un resumen público que mostrar y el editor de insignias no tiene datos públicos con los que probar reglas; lo indican. La administración sigue accediendo a las demás páginas. La lista de personas administradoras se lee del archivo de configuración del repositorio; cuando la sesión no puede leer ese archivo, la página **Inicio de sesión** indica que la lista no está disponible.

## Detalles del cifrado

Véase [Seguridad](page:concepts/security#cifrado).
