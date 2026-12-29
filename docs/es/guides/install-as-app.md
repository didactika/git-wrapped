---
title: "Instalar como app"
summary: "Abrir su Wrapped desde la pantalla de inicio, el menú Inicio o el Dock, en su propia ventana, y qué sigue funcionando sin conexión."
order: 25
---

git-wrapped puede instalarse desde el navegador como una aplicación. Se abre entonces en su propia ventana, sin la barra de direcciones ni las pestañas del navegador, desde un icono de la pantalla de inicio de un teléfono o una tableta, del menú Inicio de un ordenador o del Dock. Es el mismo sitio: no se descarga nada de una tienda de aplicaciones y no hay nada que actualizar a mano.

## Qué ofrece

- **Su propia ventana o pantalla completa.** La historia y las estadísticas usan toda la ventana. En un ordenador, la ventana aprovecha su ancho real.
- **Un inicio rápido.** Los archivos del sitio que no cambian (la página, los scripts, los estilos, las fuentes y los iconos) se conservan en el dispositivo, de modo que la aplicación se abre al instante, también con una conexión lenta.
- **Accesos directos.** En el icono de la aplicación, donde el sistema lo permite (pulsación larga en Android, clic derecho en un ordenador), **Abrir mi Wrapped** y **Mi trayectoria** abren directamente esas pantallas.
- **Un aviso cuando hay una versión nueva.** Consulte [Versiones nuevas](#versiones-nuevas).

## Instalarla

El sitio ofrece instalarla en dos lugares, y solo mientras el navegador pueda instalarla y la aplicación no esté instalada.

<Screenshot src="asset:es/install-card.webp" alt="La portada con una tarjeta que dice Instala git-wrapped demo y ábrelo como una app, con los botones Instalar y Ahora no" caption="La invitación en su portada: Instalar, Ahora no y No volver a mostrar." url="#/home" />

1. **La invitación.** Después de iniciar sesión y tocar la página, aparece una tarjeta en su portada. Seleccione **Instalar** y confirme en la ventana del navegador.
2. **La entrada de la barra superior.** **Instalar app** permanece en la barra superior mientras la aplicación pueda instalarse, también después de descartar la invitación.

<Screenshot src="asset:es/install-entry.webp" alt="La barra superior con el botón Instalar app junto al selector de idioma y el botón de cerrar sesión" caption="La entrada Instalar app de la barra superior." url="#/home" />

La invitación nunca aparece en la pantalla de acceso, dentro de la historia ni en las demás pantallas: solo en su portada. **Ahora no** la oculta durante siete días. **No volver a mostrar** la oculta de forma definitiva; la entrada de la barra superior permanece. Una vez instalada la aplicación, no se muestra ninguna de las dos.

### Chrome, Edge, Brave y otros navegadores basados en Chromium

En un ordenador y en Android, **Instalar** abre la confirmación del navegador. La aplicación aparece en la lista de aplicaciones del sistema y, en Android, en la pantalla de inicio.

### Safari en iPhone y iPad

Safari no muestra una ventana de instalación, de modo que el sitio explica los pasos. Seleccione **Instalar app** en la barra superior, o **Cómo instalar** en la invitación.

<Screenshot src="asset:es/install-ios.webp" alt="Una hoja con tres pasos y un dibujo para cada uno: tocar Compartir, elegir Añadir a pantalla de inicio, tocar Añadir" caption="Los pasos para iPhone y iPad." url="#/home" />

1. Toque el botón **Compartir**, el cuadrado con una flecha de la barra del navegador.
2. Elija **Añadir a pantalla de inicio**. Desplace la lista hacia abajo si no la ve.
3. Toque **Añadir**.

Los mismos pasos valen para los demás navegadores en iPhone y iPad. Si la opción no aparece, abra la página en Safari.

### Safari en Mac

Seleccione **Instalar app** y siga la hoja: **Compartir**, **Añadir al Dock…**, **Añadir**.

### Firefox

Firefox en Android instala el sitio desde su menú: abra el menú (los tres puntos), elija **Instalar** y confirme. Firefox en un ordenador no instala aplicaciones web; la entrada de la barra superior lo indica.

<Screenshot src="asset:es/install-firefox.webp" alt="Un mensaje que dice que Firefox en el ordenador no instala aplicaciones web y sugiere Chrome, Edge o Safari" caption="Lo que dice el sitio en Firefox en un ordenador." url="#/home" />

## Acceso y sesiones

La aplicación usa el mismo acceso que el sitio, y la sesión se conserva solo mientras la ventana de la aplicación está abierta. Al cerrar la aplicación y volver a abrirla, inicie sesión de nuevo. Al cerrar sesión se elimina la sesión del dispositivo.

## Sin conexión

| Sin conexión | |
|---|---|
| La aplicación se abre | Sí. La página, los estilos, los scripts, las fuentes y la configuración pública proceden del dispositivo. |
| Su Wrapped, su trayectoria y la administración | No. La aplicación nunca guarda datos personales en el dispositivo, de modo que se necesita conexión cada vez. |
| Iniciar sesión | No. Necesita el servicio de acceso. La página lo indica. |

Mientras no hay conexión, un aviso en la parte inferior de la pantalla lo indica. Si los archivos guardados no están disponibles, el navegador muestra una página sin conexión con el botón **Reintentar**.

## Versiones nuevas

Cuando el sitio se publica de nuevo, la aplicación lo detecta mientras está abierta y muestra **Hay una versión nueva** con el botón **Actualizar**. Nada se recarga por sí solo: elija **Actualizar** cuando esté listo, o **Más tarde** para seguir trabajando. El aviso no aparece mientras se ve una historia. Tras actualizar, los archivos de la versión anterior se eliminan del dispositivo.

## Quitar la aplicación

Quítela como cualquier otra aplicación del sistema: desde la lista de aplicaciones o desde el icono de la pantalla de inicio. Los archivos que el sitio conservó en el dispositivo también pueden eliminarse desde los datos del sitio de la dirección, en los ajustes del navegador.

## Para administradores y personas que despliegan

La compilación escribe por sí sola el manifiesto de la aplicación y el service worker; no es necesario configurar nada.

- El nombre de la aplicación es el `title` de la configuración, y su idioma el primero de `languages`.
- Todas las direcciones son relativas, de modo que la misma compilación funciona en la raíz de un dominio o bajo una ruta, como la demostración Team bajo `/team/`. Dos sitios del mismo origen conservan archivos separados.
- Los archivos guardados son únicamente los estáticos del sitio. Consulte [Seguridad](page:concepts/security) para saber qué no se guarda nunca y cuál es la política que permite el worker, y [Archivos publicados](page:reference/published-files) para los archivos.
