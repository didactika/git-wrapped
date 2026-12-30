---
title: "Guardar desde la administración"
summary: "En una instancia con almacén de ajustes, la administración guarda por sí sola, conserva un historial y restaura ajustes anteriores."
order: 49
---

Una instancia puede conservar lo que editan sus personas administradoras en un **almacén de ajustes**, un repositorio privado distinto del repositorio del sitio (véase [Almacén de ajustes](page:guides/developers/settings-store)). Con un almacén no hay nada que aplicar: la administración guarda cada cambio por sí sola. Sin él, los cambios se reúnen y se aplican como se describe en [Aplicar los cambios](page:guides/administrators/apply-the-changes).

## Quién puede guardar

Inicie sesión con su cuenta de GitHub o de GitLab y tenga el rol de administración. Con cualquier otro acceso, incluido un enlace personal, la administración es de **solo lectura**.

## Guardado

Un cambio se guarda poco después de hacerlo. La marca de la parte superior de la administración indica su estado y abre el historial.

| Marca | Significado |
|---|---|
| Guardando… | El cambio está en camino. |
| Guardado | El cambio está en el almacén. |
| Sin guardar | Algo lo ha detenido. Un mensaje en la página dice qué y ofrece lo que puede hacerse. |
| Solo lectura | Esta sesión no puede guardar. |

Si abandona la página con algo sin guardar, el navegador pide confirmación.

| Mensaje | Qué hacer |
|---|---|
| Corrige esto para guardar | Corrija los campos indicados. No se guarda nada hasta que toda la configuración sea válida. |
| Esto cambia quién puede ver qué | Confirme un cambio de personas administradoras o de las cuentas de una persona. |
| Vuelve a entrar para guardarlo | Ese tipo de cambio exige un inicio de sesión de los últimos diez minutos. Vuelva a iniciar sesión; sus cambios se conservan. |
| Se cambió en otro sitio | Otra persona, u otra pestaña, guardó mientras editaba. Guarde también sus cambios o descártelos. |
| Estos cambios no se pueden guardar | Debe quedar al menos una persona administradora que pueda iniciar sesión, y el resultado debe ser una configuración válida. |
| Tus cambios no se han guardado | El servicio de inicio de sesión no pudo escribirlos. Siguen en la página; seleccione **Reintentar**. |

Lo guardado llega al sitio con su siguiente publicación. El nombre del sitio, los idiomas y los segundos de cada pantalla se muestran antes a quienes tienen la sesión iniciada.

## Qué se guarda y qué permanece en el repositorio

El almacén contiene el nombre del sitio, los idiomas, la zona horaria, el periodo, el día de generación, los años publicados, el ritmo de la historia, el historial, las personas y sus cuentas, las exclusiones, las personas administradoras, los repositorios que se leen de cada fuente, el interruptor de los avisos y las insignias, arquetipos y modificadores.

Las fuentes, las credenciales, los proveedores de acceso, el cifrado y el dominio solo se cambian en el archivo de configuración del repositorio; la administración los muestra y lo indica.

## Historial y restauración

**Historial** enumera lo guardado, de lo más reciente a lo más antiguo, con quién lo guardó. **Restaurar** guarda de nuevo el contenido de una entrada anterior como el más reciente; no se borra nada. Restaurar pide la misma confirmación y el mismo inicio de sesión reciente que cualquier cambio de quién puede ver qué.

En un sitio de demostración lo guardado permanece en la pestaña del navegador y no se envía a ningún sitio.
