---
title: "Roles y demostración"
summary: "Los dos roles del sitio, cómo una cuenta pasa a ser de administración y en qué se diferencia una demostración de una instancia real."
order: 30
---

## Roles

| Rol | Qué abre | Cómo lo obtiene una cuenta |
|---|---|---|
| Persona | Su portada, su historia, su trayectoria y **Actualizar mis datos**. | Cualquier cuenta que sea miembro de la instancia. |
| Administración | El área de administración: panel, personas, selección de datos, años, ajustes y pantallas, insignias y arquetipos, inicio de sesión, sincronización y cambios pendientes. | El inicio de sesión está en `admins` de la configuración (instancias sin cifrado), o lo indica el servicio de claves. Con `admin_by_link`, también lo da el enlace personal de quien administra. |

Una cuenta puede tener ambos. Entonces un selector en la parte superior, **Administración** y **Mi Wrapped**, permite cambiar entre los dos sin volver a iniciar sesión, y el navegador recuerda la última elección: una persona administradora que también tiene un Wrapped llega al panel, salvo que la última elección fuera **Mi Wrapped**. El panel muestra una tarjeta con el Wrapped de esa persona. En una instancia cifrada, una persona administradora cuya cuenta no es miembro de los datos pasa directamente al área de administración.

`admins` enumera los inicios de sesión: `login` para una cuenta de GitHub y `servidor/usuario` para una cuenta de cualquier otra plataforma. Cada entrada es una cuenta: las demás cuentas de la misma persona no reciben el rol si no figuran también. En una instancia sin cifrado la lista es pública, porque los nombres de usuario de GitHub y GitLab son públicos. Una instancia cifrada no publica la lista y el rol lo da únicamente el servicio de claves, salvo que `admin_by_link` esté activado: entonces también lo lleva el archivo cifrado de quien administra (véase [Administrar con un enlace personal](page:guides/administrators/configure-sign-in)).

Un miembro que no es administrador nunca ve el área de administración: sus direcciones llevan de vuelta a la portada. Una cuenta que no es miembro ni administradora ve «Esta cuenta no tiene acceso aquí» y puede cerrar sesión.

## Demostración e instancias reales

| | Demostración | Instancia real |
|---|---|---|
| Pantalla de acceso | **Explora como persona** y **Explora como admin**, junto a los proveedores si los hay | Los proveedores configurados y, en instancias cifradas, el enlace personal |
| Quién es usted | Un rol: la persona ficticia «Demo Persona» o la administración de demostración | Su propia cuenta |
| Datos | Ficticios para la persona; el área de administración muestra la organización sintética o las personas colaboradoras públicas de la demostración | Las contribuciones reales |
| Guardado | Los cambios permanecen en la pestaña del navegador y no se envían. En un sitio de demostración, un aviso en la parte superior lo indica. | Los cambios se guardan en el [almacén de ajustes](page:guides/administrators/save-changes) cuando existe y, en caso contrario, se producen como YAML, una solicitud de cambios o la ejecución de un flujo de trabajo |
| **Actualizar mis datos** | Requiere iniciar sesión con GitHub, por lo que no se aplica | Disponible para cuentas de GitHub |
| **Sincronizar ahora** | Explica que desde la demostración no se publica nada | Inicia el flujo de trabajo de publicación |

Una instancia real puede incluir también la persona ficticia junto a los datos reales con `demo_user: true`, para que las personas vean un ejemplo.

Los roles de demostración se abren también con direcciones: `#/demo/person` y `#/demo/admin`, y `#/demo/admin/sync` lleva directamente a una página. Véase [Direcciones](page:reference/addresses).
