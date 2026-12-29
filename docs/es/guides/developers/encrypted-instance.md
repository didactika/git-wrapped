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

Sin él se genera un secreto aleatorio nuevo en cada compilación y todas las claves anteriores dejan de funcionar. Un valor más corto detiene la compilación.

## 2. Compile con un archivo de claves

```sh
WRAPPED_MASTER_KEY=<43 caracteres en base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

`--keys-out` debe estar fuera de la carpeta del sitio, o la compilación se detiene. Escribe dos archivos, uno junto al otro:

| Archivo | Contiene | Se usa para |
|---|---|---|
| `keys.json` | El secreto maestro y, para cada persona, su archivo, su clave y su enlace personal (`#u=<archivo>&k=<clave>`) | Distribuir enlaces personales |
| `worker-accounts.json` | Un mapa de `github:<login>` o `gitlab:<host>:<login>` (en minúsculas) a `{ file, key, admin }` | El secreto `ACCOUNTS` del servicio de inicio de sesión |

No publique nunca ninguno de los dos y manténgalos fuera del repositorio.

## 3. Entregue las claves

Hay dos formas, y pueden usarse juntas.

- **Enlaces personales.** Envíe a cada persona su enlace de forma privada. La persona lo pega en la ventana de **Entrar con enlace personal** o lo abre. Quien tenga el enlace puede abrir el archivo de esa persona. Para revocar todos los enlaces, compile con un secreto maestro nuevo.
- **Inicio de sesión con el servicio de claves.** Ejecute el [servicio de inicio de sesión](page:reference/sign-in-service) con `ACCOUNTS` establecido al contenido de `worker-accounts.json`, añada su dirección como `key_proxy` y los proveedores de acceso a la configuración (véase [Configuración del inicio de sesión](page:reference/sign-in-configuration)). Tras iniciar sesión, el servicio comprueba la cuenta con el proveedor y devuelve el archivo y la clave de esa persona, y de nadie más.

Compile de nuevo y actualice el secreto siempre que cambie la clave maestra o se añadan personas.

## Con la sincronización autoalojada

Establezca `KEYS_OUT` para la sincronización (una carpeta en un volumen que no sea el del sitio). Cada compilación escribe allí `keys.json` y `worker-accounts.json`. Copie `worker-accounts.json` en el secreto que lee el servicio de inicio de sesión (`accounts` en Kubernetes) y reinicie el servicio. Use un `WRAPPED_MASTER_KEY` fijo (secreto `master-key`) para que las claves no cambien en cada compilación. Véase [Despliegue autoalojado](page:guides/developers/self-hosted-deployment).

## Qué muestra el área de administración

En una instancia cifrada, el panel y la lista de personas no tienen un resumen público que mostrar y el editor de insignias no tiene datos públicos con los que probar reglas; lo indican. La administración sigue accediendo a las demás páginas.

## Detalles del cifrado

Véase [Seguridad](page:concepts/security#cifrado).
