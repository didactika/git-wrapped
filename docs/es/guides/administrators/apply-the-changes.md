---
title: "Aplicar los cambios"
summary: "Revise en una sola página todo lo que cambió, con una comparación legible y una validación, deshaga y rehaga, y aplíquelo copiándolo, descargándolo o abriendo una solicitud de cambios."
order: 50
---

En una instancia sin [almacén de ajustes](page:guides/administrators/save-changes), las páginas del área de administración no guardan: añaden a una lista común de cambios pendientes. El botón de la parte superior derecha indica cuántos **cambios pendientes** hay y abre la página que los reúne. Los cambios se conservan mientras la pestaña siga abierta. **Deshacer** y **Rehacer** (también Ctrl+Z y Ctrl+Y fuera de un campo de texto) recorren los cambios, y escribir en un campo cuenta como un solo paso.

<Screenshot src="asset:es/admin-changes.webp" alt="La página de cambios pendientes con la lista de cambios, la comparación del archivo de configuración con las líneas añadidas marcadas, la validación y las formas de aplicar" caption="Los cambios pendientes: la lista, la comparación y las formas de aplicarlos." url="#/admin/changes" />

## Qué muestra la página

- **La lista de cambios**, cada uno enlazado con su página, con un botón para retirarlo.
- **Qué cambia en el archivo**: las líneas añadidas y quitadas en el archivo de configuración (y en el de reglas cuando hay cambios de reglas). Cuando se pudo leer el archivo del repositorio, la comparación es con él; cuando todavía no existe, los cambios lo crean; cuando no se pudo leer, solo se muestra lo que se cambia.
- **Validación** con el mismo esquema que usa la línea de comandos. Los errores indican el campo y enlazan con la página que lo edita; las opciones para aplicar permanecen desactivadas hasta corregirlos.

## Formas de aplicar

| Forma | Cómo | Cuándo |
|---|---|---|
| Copiar | **Copiar** | Cualquier cuenta, cualquier proveedor |
| Descargar | **Descargar** guarda el archivo | Cualquier cuenta, cualquier proveedor |
| Solicitud de cambios | **Abrir una solicitud de cambios** | Con sesión de GitHub, en una instancia que conoce su repositorio y puede leer su archivo de configuración |

## La solicitud de cambios

Tras una confirmación, la página crea una rama, vuelve a leer los archivos del repositorio, les aplica los cambios (se conservan los comentarios y el resto de cada archivo) y abre una sola solicitud de cambios con todos los archivos. No se fusiona nada. La primera vez, el botón dice **Permitir el acceso a GitHub para abrir una solicitud de cambios**: GitHub pide aprobar el permiso y se vuelve a la página. Con un inicio de sesión de GitHub App, los permisos son los de la instalación.

Al terminar, «Solicitud de cambios abierta» ofrece **Ver en GitHub** y **Vaciar los cambios**. Si falla, indica el motivo:

| Motivo | Significado |
|---|---|
| No autorizado | Inicie sesión de nuevo. |
| Prohibido | Su cuenta no puede escribir en el repositorio. |
| No encontrado | El repositorio o el archivo no existe, o su cuenta no puede verlo. |
| Ya existe | Ya existe una rama con ese nombre. Inténtelo de nuevo. |
| No válido | El archivo tiene errores de YAML. |
| Sin cambios | Los cambios dejan los archivos como están. |
| Red | GitHub no respondió. |

**Descartar todo** elimina todos los cambios tras una confirmación y puede deshacerse. En la demostración no se guarda nada: la página compara con un archivo de ejemplo y ofrece copiar y descargar.

Cuando se fusione la solicitud de cambios, publique el sitio de nuevo con [Sincronizar el sitio](page:guides/administrators/sync-the-site).
