---
title: "Seguridad"
summary: "El modelo de amenazas, qué datos viajan y adónde, el cifrado, la política de seguridad de contenido, las protecciones durante la compilación y recomendaciones de despliegue."
order: 50
---


Esta página describe cómo protege git-wrapped los datos que trata, qué publica y qué se espera de quien lo despliega. Para comunicar una vulnerabilidad, siga las instrucciones de `SECURITY.md` en la raíz del repositorio.

## Modelo de amenazas

git-wrapped genera un sitio estático a partir del historial de sus repositorios. Se consideran los siguientes activos.

| Activo | Protección |
|---|---|
| Tokens de acceso de las fuentes | Se leen de variables de entorno. Nunca se escriben en el sitio generado, en la caché ni en el registro. |
| Datos personales de las personas colaboradoras | Las instancias públicas publican solo lo público. Las privadas publican archivos cifrados. Las direcciones de correo nunca se publican. |
| Claves y enlaces personales | Se escriben únicamente en el archivo indicado con `--keys-out` y en `worker-accounts.json`, junto a él; ambos quedan fuera de la carpeta del sitio y solo los puede leer su propietario. |
| Clave maestra | Se lee del entorno. No se escribe en ningún archivo ni registro. |
| Personas que visitan el sitio | El sitio es estático, no ejecuta código de terceros y no envía nada a servidores distintos del suyo, la API de GitHub, los servidores de los proveedores de inicio de sesión configurados y el servicio de inicio de sesión de la instancia. |
| El entorno de compilación | La compilación lee los archivos de configuración con límites de tamaño y rechaza las rutas que salen de la carpeta de trabajo. |

El archivo de configuración es una entrada de confianza: quien puede modificarlo decide qué servidores reciben los tokens. Revise sus cambios como revisaría código.

## Qué datos viajan y adónde

| Dato | Origen | Destino | Observaciones |
|---|---|---|---|
| Commits, pull requests, revisiones e incidencias | API de la plataforma, o un repositorio git | El entorno de compilación | Se leen con un token de solo lectura. Se rechazan las redirecciones a otro servidor, de modo que un token nunca se envía fuera del servidor configurado. |
| Resultados por persona | La compilación | La carpeta `data` del sitio | JSON en claro en instancias públicas, archivos cifrados en las privadas. |
| Mensajes de commit | La compilación | No se publican como texto | Solo aparecen las palabras más frecuentes y el título del mayor commit de cada persona. |
| Token de inicio de sesión | El proveedor, mediante el inicio de sesión | El navegador de la persona y, después, el proveedor y el servicio de inicio de sesión | Un token de GitHub permanece en el almacenamiento de sesión de la pestaña mientras dura la sesión, porque lo usan la actualización de datos y el área de administración. El token de cualquier otro proveedor se descarta en cuanto se confirma la identidad. Nunca en la barra de direcciones, nunca en el almacenamiento local, nunca en otro servidor. |
| Clave personal | El enlace `#u=<archivo>&k=<clave>` | El navegador de la persona | La parte posterior a `#` nunca se envía al servidor ni se incluye en la cabecera `Referer`. Mientras dura la sesión, la clave se conserva en IndexedDB como clave no extraíble: la página puede descifrar con ella, pero ningún script puede leer sus bytes. |

## Cifrado

Con `encrypt: true`, el archivo de cada persona se cifra con AES-GCM y una clave de 256 bits.

- La clave de cada persona se deriva con HKDF-SHA-256 del secreto maestro y del identificador de la persona. Las claves de personas distintas, y las de secretos maestros distintos, son independientes.
- Cada archivo usa un vector de inicialización aleatorio nuevo de 96 bits, por lo que un vector no se reutiliza con la misma clave. El archivo contiene el vector, el texto cifrado y la etiqueta de autenticación de 16 bytes. Comienza con el número de su formato, el 2.
- Cada archivo queda ligado a su nombre (datos autenticados adicionales), de modo que un archivo colocado con el nombre de otro no se abre, ni siquiera con su propia clave.
- Un archivo alterado, truncado o abierto con una clave incorrecta no supera la autenticación. El error es siempre el mismo mensaje, de modo que no revela si falló la clave o los datos.
- Una clave debe tener exactamente 256 bits (43 caracteres en base64url). `WRAPPED_MASTER_KEY` debe tener al menos 256 bits; un valor más corto detiene la compilación. Si no se define, se genera un secreto maestro aleatorio nuevo en cada compilación. La sincronización autoalojada no publica un sitio cifrado sin él.
- Los nombres de archivo se derivan del identificador y del secreto maestro, por lo que no revelan a quién pertenece cada archivo.

Quien dispone de un enlace personal puede abrir el archivo de esa persona. Distribuya los enlaces de forma privada. Para revocarlos todos, compile con un secreto maestro nuevo.

## Identidad y sesión

- **Identidad estable.** Un nombre de usuario de GitHub, GitLab, Gitea, Forgejo o Codeberg puede quedar libre y registrarlo otra persona. El sitio y el servicio de inicio de sesión comparan además esas cuentas por su identificador numérico. Las cuentas de Azure DevOps se comparan por los identificadores del directorio y del objeto, y las de Bitbucket Cloud por el `account_id`. Un nombre de inicio de sesión que es un correo nunca se compara por la parte anterior a `@`.
- **Identificadores publicados.** Un sitio sin cifrar publica el identificador numérico de cada cuenta, que las plataformas ya muestran públicamente, y, en Azure DevOps, un resumen SHA-256 de los identificadores del directorio y del objeto. Un sitio cifrado no publica ninguno.
- **Fin de la sesión.** La sesión dura hasta ocho horas. Cerrar sesión elimina del navegador la sesión y todas las claves guardadas y revoca el token: el de GitHub mediante el servicio de inicio de sesión y el de GitLab directamente. Gitea, Forgejo, Codeberg, Bitbucket Cloud y Azure DevOps no ofrecen revocación; sus tokens caducan por sí solos.
- **Sin IndexedDB.** Cuando el navegador lo rechaza, la clave solo dura mientras la página permanece abierta, y al recargar se vuelve a pedir el enlace o el inicio de sesión.

## Política de seguridad de contenido

Cada sitio generado incluye una política de seguridad de contenido estricta en una etiqueta `<meta>` de `index.html`, por lo que se aplica en cualquier servidor estático:

```
default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline';
img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://api.github.com;
media-src 'none'; manifest-src 'self'; worker-src 'self'; object-src 'none'; frame-src 'none';
base-uri 'none'; form-action 'none'
```

- No hay scripts en línea ni `eval`. Si la página llegara a contener un script o un elemento de estilo en línea, se autoriza por su hash y nunca con `'unsafe-inline'`. Un manejador de eventos en línea, una dirección `javascript:` o un script de otro servidor detienen la compilación.
- Solo se admiten en línea los atributos de estilo (los escribe el reproductor en cada pantalla); los elementos de estilo no.
- Las fuentes y las imágenes las sirve el propio sitio. Las hojas de estilo remotas y las indicaciones de preconexión que se encuentren en la página se eliminan durante la compilación y se escribe un aviso en el registro.
- `connect-src` enumera los orígenes con los que puede comunicarse el navegador. El servicio de inicio de sesión y los servidores de GitLab indicados en la sección `auth` de la configuración se añaden por sí solos. Para añadir otros servidores, indíquelos en la compilación:

```sh
git-wrapped build --config config/wrapped.yml --out dist --csp-connect https://auth.example.org,https://keys.example.org
```

Se rechaza un comodín que abarque todos los servidores y cualquier dirección que no use `https`. `--csp-style-inline` permite además elementos de estilo; úselo solo si una personalización lo exige.

La compilación escribe también un archivo `_headers` con las cabeceras que una etiqueta `<meta>` no puede expresar: `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (cámara, micrófono, geolocalización y funciones similares desactivadas), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y cabeceras de aislamiento entre orígenes. Netlify y Cloudflare Pages aplican este archivo tal cual. GitHub Pages no admite cabeceras propias; allí la protección es la política de la etiqueta `<meta>`. En otros servidores, copie los valores de `_headers` a la configuración del servidor.

## Service worker y uso sin conexión

El sitio registra un service worker (`sw.js`, un script del propio sitio y nunca en línea; la política lo permite con `worker-src 'self'`) para poder instalarse como aplicación y abrirse sin conexión. El worker es deliberadamente estrecho.

| Qué conserva | Qué no conserva ni toca nunca |
|---|---|
| La página, los scripts y los estilos compilados (sus nombres llevan un hash), las fuentes, los iconos, el manifiesto y la página sin conexión. | `data/people/*` (el Wrapped de cada persona, en texto plano o cifrado), todos los archivos `.enc`, `data/index.json` y `data/summary.json`. |
| `data/config.json`, la configuración pública. Se consulta primero la red; la copia guardada se usa solo cuando no hay conexión o la red es lenta. | Las respuestas del servicio de acceso, del servicio de claves, de la API de GitHub y de los servidores de GitLab; cualquier otro origen; cualquier petición con cabecera `Authorization`; cualquier método distinto de GET. |

- Solo se guardan los archivos enumerados cuando se compiló el sitio. Todo lo demás se deja al navegador, como si no hubiera worker. El worker vuelve a leer la lista y descarta lo que parezca privado.
- Una carga de página se responde siempre con la página guardada. La dirección que se pidió, por ejemplo aquella a la que vuelve un inicio de sesión con su código de un solo uso, no se guarda nunca.
- Una respuesta solo se guarda si está completa, procede del mismo origen y no pide que no se conserve (`no-store`, `private`).
- Cada versión del sitio tiene su propia caché, con un nombre derivado de un hash de sus archivos. Cuando una versión nueva toma el relevo, se borran las cachés de la anterior. Dos sitios del mismo origen conservan cachés separadas.
- Una versión nueva espera hasta que la persona decide actualizar. La página nunca se recarga por sí sola.
- Al cerrar sesión se elimina la sesión de la pestaña y, como segunda salvaguarda, se borran de las cachés del sitio las respuestas guardadas que contengan datos personales.
- En una instancia cifrada, los archivos cifrados y las claves viajan como antes y el worker no los guarda nunca.

## Protecciones durante la compilación

- **Identificadores.** El identificador de una persona se usa como nombre de archivo y en los enlaces. Solo puede contener letras, cifras, punto, guion y guion bajo, hasta 64 caracteres, y no puede empezar por punto ni por guion. Los identificadores que se generan a partir de nombres de cuenta se sanean y se hacen únicos. Los nombres de servidor, organizaciones, grupos, códigos de idioma, el dominio propio y los nombres de variable de entorno de la configuración se validan del mismo modo.
- **Rutas.** Los archivos indicados en `rules` y en las entradas de los módulos deben quedar dentro de la carpeta del archivo de configuración o del directorio de trabajo, y los módulos dentro del directorio de trabajo. El archivo de claves y la caché deben quedar fuera de la carpeta del sitio, o la compilación se detiene.
- **Módulos.** Los módulos se compilan en `modules.js`, que sirve el propio sitio, con la misma política de seguridad de contenidos. Sus proveedores de datos se ejecutan aislados, sin red, variables de entorno ni tokens (véase [Módulos](page:guides/developers/modules)).
- **Tamaños.** El archivo de configuración se limita a 1 MiB, el de reglas a 1 MiB y cada archivo de entrada de un módulo a 8 MiB como máximo.
- **Secretos.** Los valores de las variables de entorno cuyo nombre contiene `TOKEN`, `SECRET`, `PASSWORD`, `PRIVATE_KEY`, `MASTER_KEY` o `API_KEY`, y las claves de la compilación, se buscan en el sitio terminado. Si se encuentra alguno, la compilación falla y no se publica nada. En los mensajes de error y en el registro, estos valores y los formatos habituales de token se sustituyen por `***`. Las direcciones de correo del registro se abrevian.
- **Redirecciones.** Las peticiones que llevan un token solo siguen redirecciones dentro del mismo servidor.
- **Fuentes git.** Una fuente de `type: git` debe ser un repositorio de confianza, porque git lee la configuración que contiene; no utilice repositorios cuyo contenido no controle.

- **Credenciales.** Una credencial se lee del entorno o del archivo que señala la variable con el sufijo `_FILE`. Los archivos publicados indican solo su nombre, su estado y su fecha de caducidad. En una instancia cifrada, solo una persona administradora puede descifrarlos. Los mensajes de la compilación y de la línea de órdenes eliminan los valores de las credenciales, también los de la base de datos de analítica y la clave de la GitHub App.

## Cadena de suministro

- Los flujos de trabajo del repositorio no declaran permisos por defecto y cada trabajo solicita únicamente los que necesita. Las acciones están fijadas a un commit y la descarga del repositorio no conserva las credenciales.
- La Action compuesta entrega sus entradas al intérprete como variables de entorno, nunca dentro del script, e instala las dependencias desde el archivo de bloqueo sin ejecutar sus scripts de instalación.
- La imagen del contenedor se basa en una imagen de Node.js fijada, se ejecuta con el usuario sin privilegios `node` y no contiene secretos. Dependabot actualiza las dependencias cada semana y CodeQL analiza el código.

## Recomendaciones de despliegue

1. Utilice un token de grano fino y solo lectura, limitado a la organización, o una GitHub App con permisos de solo lectura. Guárdelo como secreto del repositorio o de un entorno, nunca en el archivo de configuración.
2. Ejecute el flujo únicamente con `schedule`, `workflow_dispatch` o cambios en ramas protegidas. No lo ejecute en pull requests de bifurcaciones ni use `pull_request_target` con él.
3. Proteja la rama predeterminada y exija revisión para los cambios en `config/` y en el flujo de trabajo. Utilice un archivo `CODEOWNERS` para ellos.
4. Fije la Action a un commit completo en lugar de una etiqueta y deje que Dependabot la actualice.
5. En instancias privadas, escriba el archivo de claves fuera de la carpeta del sitio, manténgalo fuera del repositorio y entregue cada enlace solo a su titular.
6. Sirva el sitio únicamente por HTTPS y, si el servidor lo permite, active HTTP Strict Transport Security.
7. Con Docker, ejecute con `--user "$(id -u):$(id -g)"` para que los archivos que se crean le pertenezcan.
8. Active el análisis de secretos, la protección de envíos (push protection) y las alertas de Dependabot en el repositorio.
