---
title: "Archivos publicados"
summary: "Los archivos que escribe una compilación, qué contiene cada uno, cuáles son públicos y cuáles no deben publicarse nunca."
order: 70
---

## El sitio

| Archivo | Qué contiene |
|---|---|
| `index.html` y la aplicación compilada | El sitio estático, con su política de seguridad de contenido en una etiqueta `<meta>` |
| `manifest.webmanifest` | El manifiesto de la aplicación: nombre, idioma, iconos y los dos accesos directos. Todas sus direcciones son relativas. |
| `sw.js` | El service worker. Enumera los archivos estáticos que se conservan en el dispositivo y lleva una versión derivada de su contenido. |
| `offline.html`, `offline.css`, `offline.js` | La página que muestra el navegador cuando se pide una página sin conexión y no hay nada guardado |
| `_headers` | Las cabeceras HTTP que una etiqueta `<meta>` no puede expresar, para los alojamientos que aplican el archivo |
| `modules.js`, `modules.css` | Solo con `modules`: los módulos compilados |
| `CNAME` | Solo cuando se establece `domain` (dominio propio en GitHub Pages) |
| `.nojekyll` | Indica a GitHub Pages que no procese la carpeta |

## `data/`

| Archivo | Cuándo | Qué contiene |
|---|---|---|
| `data/config.json` | Siempre | Título, idiomas, zona horaria, periodo, el día del cambio de año cuando no es el predeterminado, día de publicación, si está cifrado o es una demostración, cuándo se generó, cuántas personas tiene, los proveedores de acceso, la administración y los identificadores de sus cuentas, y el repositorio y el flujo de trabajo que inicia la pestaña Sincronizar. Incluye el tipo de despliegue. Ningún secreto. |
| `data/credentials.json` | Sin cifrado, cuando una fuente pide una credencial | Para cada fuente: su plataforma y su nombre, los nombres de sus variables de credencial, el estado de cada una y la fecha de caducidad cuando se conoce. Ningún valor. |
| `data/admin/<archivo>.enc` | Instancias cifradas con `admins` | Un archivo por persona, todos del mismo tamaño. El de quien administra, cifrado con su clave, contiene el estado de las credenciales y la clave de los dos archivos siguientes; los demás son relleno que ninguna clave abre, de modo que la lista de archivos no dice quién administra. |
| `data/admin/site.enc` | Instancias cifradas con `admins` | Solo para la administración: el índice, el resumen y el texto de los archivos de configuración y de reglas. Cifrado con la clave que solo contiene el archivo de quien administra. Un archivo que parezca contener una credencial se deja fuera. |
| `data/admin/stats.enc` | Instancias cifradas con `admins` | Solo para la administración: las cifras de hasta 60 personas, para las vistas previas de pantallas e insignias. Cifrado con la misma clave. |
| `data/people/<id>.json` | Instancias públicas | El archivo ligero de una persona: `v`, `id`, `name`, `login`, `current` (la clave del periodo actual), `years` (de cada año publicado, sus fechas, su archivo y un resumen de sus cifras, en el que el calendario se escribe como los commits de cada día contados desde el inicio del periodo), `next` (el siguiente año que se abre por sí solo) y `totals`, que abarcan solo los años publicados y los nombran en `over`. |
| `data/people/<id>/<año>.json` | Instancias públicas | El Wrapped de esa persona para un año. El navegador lo carga a partir del archivo ligero. |
| `data/people/<archivo>.enc` | Instancias cifradas | Los mismos dos tipos de archivo, cifrados con la clave de la persona y ligados al nombre del archivo. Cada año tiene un nombre propio que no revela ni la persona ni el año; el archivo ligero los enumera, junto con la vista previa de los años ocultos de una persona administradora. |
| `data/index.json` | Instancias públicas | Para cada persona: id, nombre, cuentas (con su identificador numérico, `uid`), commits y años. El sitio solo lo usa para encontrar el archivo de la cuenta que inició sesión. |
| `data/summary.json` | Instancias públicas | Para cada persona: estado, primera y última actividad, pull requests, revisiones y, por proyecto y mes, commits y líneas. Alimenta el panel de administración y la lista de personas. |

Una instancia cifrada no publica ni `index.json` ni `summary.json`.

## Archivos que no se publican nunca

| Archivo | Contiene |
|---|---|
| `keys.json` (`--keys-out`) | El archivo, la clave y el enlace personal de cada persona |
| `worker-accounts.json` (junto a él) | Las cuentas y claves del servicio de inicio de sesión |
| `worker-secrets.json` (junto a él) | Las mismas cuentas, repartidas en los secretos de un Worker de Cloudflare |
| La caché (`--cache`) | Los datos recogidos |

La compilación se detiene si alguno está dentro de la carpeta de salida, y busca en el sitio terminado los valores de los secretos antes de terminar.

## Qué contiene un archivo de Wrapped

Para cada periodo: la persona, la fecha de generación, el periodo, la zona horaria, las estadísticas, el arquetipo y las insignias, la lista de pantallas que existen, los commits de cada año y las fuentes. Los mensajes de commit no se publican como texto: solo aparecen las palabras más frecuentes y el título del commit más grande. Las direcciones de correo nunca se publican.
