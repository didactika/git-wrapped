---
title: "Aplicar los cambios"
summary: "Copie o descargue el YAML que producen las pestañas de administración, o abra una solicitud de cambios con su propia sesión de GitHub."
order: 50
---

Las pestañas que editan la configuración (**Selección de datos**, **Insignias y arquetipos** e **Inicio de sesión**) terminan en el mismo panel: **Cambios para** el archivo de configuración, con el YAML que se aplicará. Contiene únicamente las claves que cambia la pestaña.

Hay tres formas de aplicarlo.

| Forma | Cómo | Cuándo |
|---|---|---|
| Copiar | **Copiar** y pegar en `config/wrapped.yml` | Cualquier cuenta, cualquier proveedor |
| Descargar | **Descargar** guarda `wrapped-changes.yml` | Cualquier cuenta, cualquier proveedor |
| Solicitud de cambios | **Abrir una solicitud de cambios** | Con sesión de GitHub, en una instancia que conoce su repositorio |

## La solicitud de cambios

Con su propia sesión de GitHub, la página crea una rama, incorpora los cambios al archivo de configuración del repositorio indicado por `repository` y abre una solicitud de cambios. Los comentarios y el resto del archivo se conservan como estaban. No se fusiona nada sin su revisión.

La primera vez, el botón dice **Permitir el acceso a GitHub para abrir una solicitud de cambios**: GitHub le pide aprobar el permiso y usted vuelve a la misma pestaña. Con un inicio de sesión de GitHub App, los permisos son los de la instalación.

Al terminar, el panel muestra «Solicitud de cambios abierta» con un enlace **Ver en GitHub**. Si falla, indica el motivo:

| Motivo | Significado |
|---|---|
| No autorizado | Inicie sesión de nuevo. |
| Prohibido | Su cuenta no puede escribir en el repositorio. |
| No encontrado | El repositorio o el archivo no existe, o su cuenta no puede verlo. |
| Ya existe | Ya existe una rama con ese nombre. Inténtelo de nuevo. |
| No válido | El archivo de configuración tiene errores de YAML. |
| Red | GitHub no respondió. |

El panel está desactivado mientras un campo tenga un error. En la demostración no se guarda nada: copie o descargue el YAML para probarlo.

Cuando se fusione la solicitud de cambios, publique el sitio de nuevo con [Sincronizar el sitio](page:guides/administrators/sync-the-site).
