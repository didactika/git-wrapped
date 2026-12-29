---
title: "Privacidad y acceso"
summary: "Quién ve qué, las tres capas de datos, instancias públicas y cifradas, y qué no se publica nunca."
order: 40
---


## Inicio de sesión

El sitio se abre en una pantalla de inicio de sesión. El Wrapped de nadie se muestra sin iniciar sesión y el sitio nunca lista personas. Lo que usted ve depende de cómo inicia sesión:

| Cómo inicia sesión | Qué ve |
|---|---|
| **Continuar con GitHub** o **Continuar con GitLab** | Su propio Wrapped y, si su cuenta es administradora, el área de administración. |
| **Entrar con enlace personal** | Su propio Wrapped, desde el enlace que le enviaron (instancias cifradas). Con `admin_by_link`, el enlace de quien administra abre también el área de administración. |
| **Explora como…** (roles de demostración) | Un rol de demostración: una persona ficticia o la administración. En un sitio de demostración la organización es sintética; con `demo_user: true` la administración muestra la actividad real del equipo. Usted elige un rol, no una persona. |

Solo aparecen los proveedores de acceso que están configurados; también pueden ser Gitea, Forgejo, Codeberg, Bitbucket Cloud o Azure DevOps. El acceso lee su perfil público (`read:user` en GitHub, `read_user` en GitLab) para reconocerle. Un token de GitHub permanece en la pestaña del navegador (`sessionStorage`) mientras dura la sesión; el de cualquier otro proveedor se descarta en cuanto se le reconoce. La sesión caduca a las pocas horas, y cerrarla la elimina, junto con cualquier clave guardada, y revoca el token cuando el proveedor lo permite. Nada se escribe en la barra de direcciones ni en el almacenamiento local.

## Tres capas de datos

| Capa | Qué contiene | Dónde se calcula | Dónde acaba |
|---|---|---|---|
| Pública | Contribuciones a repositorios públicos, de todas las personas | Durante la compilación | En el artefacto de Pages. No en git. |
| Personal | Todo lo que una persona puede leer, también lo privado | En su navegador, tras **Actualizar mis datos** | En ningún sitio. Solo memoria. |
| Interna | Varias fuentes unidas por persona, opcionalmente cifradas | Durante la compilación, en su propio entorno | Archivos cifrados, una clave por persona |

## Instancias públicas

La compilación pública lee solo repositorios públicos (`visibility: public`). Tras iniciar sesión, cada persona ve su propio Wrapped. El sitio no muestra una lista de personas ni una clasificación. Los archivos de datos de una instancia pública son archivos estáticos del sitio; si no deben poder leerse libremente, use una instancia cifrada. Para quitar a alguien, añada su usuario a `exclude`.

Una instancia sin cifrado que lee repositorios privados (`visibility: all`) publica sus nombres y mensajes de commit en archivos legibles. La compilación rechaza esa combinación salvo que la configuración la confirme con `publish_private_data_unencrypted: true`.

## Actualizar mis datos

En la portada de la persona, **Actualizar mis datos** recalcula el Wrapped en el navegador con el token del inicio de sesión de GitHub. No se envía nada a ningún otro servidor ni se guarda nada; el resultado permanece en la pestaña hasta que se cierra. El primer acceso solo solicita `read:user`. **Incluir mis repositorios privados** vuelve a iniciar sesión con el permiso `repo` para leer también los repositorios privados. La actualización está disponible para cuentas de GitHub.

## Instancias cifradas

Con `encrypt: true`, los datos de cada persona se cifran con AES-GCM con una clave derivada de un secreto maestro y su id. El sitio publica solo texto cifrado, con nombres de archivo que no revelan a quién pertenecen, y sin lista de personas. Tras iniciar sesión, un pequeño servicio de claves devuelve el nombre del archivo y la clave de la persona (véase Autenticación). También puede abrirse con el enlace personal `https://su-sitio/#u=<archivo>&k=<clave>`: péguelo en la ventana de **Entrar con enlace personal** o ábralo directamente. La parte posterior a `#` nunca se envía al servidor y se quita de la barra de direcciones una vez leída.

Una instancia puede desactivar los enlaces personales con `personal_links: false`; entonces solo se entra iniciando sesión.

```sh
WRAPPED_MASTER_KEY=<43 caracteres en base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

`keys.json` contiene el archivo, la clave y el enlace personal de cada persona, y no el secreto maestro. Distribuya los enlaces de forma privada y no publique nunca ese archivo. Si no se define `WRAPPED_MASTER_KEY`, se genera una clave maestra aleatoria nueva en cada compilación.

Con `--keys-out` la compilación escribe además `worker-accounts.json` junto a `keys.json`: las cuentas de cada persona y su clave, para el servicio de claves descrito en [Inicio de sesión](page:reference/sign-in-configuration). No lo publique nunca.

## Qué no se publica nunca

Direcciones de correo, y nada de repositorios privados en una instancia pública. Los mensajes de commit no se publican como texto: solo aparecen las palabras más frecuentes y el título del commit más grande de cada persona.

## Compartir una pantalla

Cada pantalla de la historia tiene un botón de compartir. La imagen se dibuja en el navegador al pulsarlo, con lo que esa pantalla muestra y una marca pequeña con el nombre del sitio; no se sube nada. Se puede compartir con el selector del dispositivo (que en el móvil incluye Instagram), descargar como PNG en formato historia (9:16), publicación (4:5) o cuadrado (1:1), o copiar. Los accesos directos a Facebook, X, LinkedIn, WhatsApp, Telegram y correo llevan solo la dirección del sitio, sin fragmento ni consulta, y, salvo el de LinkedIn, un texto breve, así que nunca incluyen datos personales.
