---
title: "Roles y demostración"
summary: "Los dos roles del sitio, cómo una cuenta pasa a ser de administración y en qué se diferencia una demostración de una instancia real."
order: 30
---

## Roles

| Rol | Qué abre | Cómo lo obtiene una cuenta |
|---|---|---|
| Persona | Su portada, su historia, su trayectoria y **Actualizar mis datos**. | Cualquier cuenta que sea miembro de la instancia. |
| Administración | El área de administración: resumen, selección de datos, estudio de insignias, inicio de sesión y sincronización. | El inicio de sesión está en `admins` de la configuración, o lo indica el servicio de claves. |

Una cuenta puede tener ambos. Entonces un selector en la parte superior, **Mi Wrapped** y **Administración**, permite cambiar entre los dos. En una instancia cifrada, una persona administradora cuya cuenta no es miembro de los datos pasa directamente al área de administración.

`admins` enumera los inicios de sesión: `login` para una cuenta de GitHub y `host/login` para una cuenta de GitLab. En una instancia cifrada, el rol forma también parte de cada entrada que guarda el servicio de claves. La lista es pública, porque los nombres de usuario de GitHub y GitLab son públicos.

Una cuenta que no es miembro ni administradora ve «Esta cuenta no tiene acceso aquí» y puede cerrar sesión.

## Demostración e instancias reales

| | Demostración | Instancia real |
|---|---|---|
| Pantalla de acceso | **Entrar como persona (demostración)** y **Entrar como administración (demostración)**, junto a los proveedores si los hay | Los proveedores configurados y, en instancias cifradas, el enlace personal |
| Quién es usted | Un rol: la persona ficticia «Demo Persona» o la administración de demostración | Su propia cuenta |
| Datos | Ficticios para la persona; el área de administración muestra la organización sintética o las personas colaboradoras públicas de la demostración | Las contribuciones reales |
| Guardado | No se guarda nada. En un sitio creado con `git-wrapped demo`, un aviso en la parte superior lo indica. | Los cambios se producen como YAML, una solicitud de cambios o la ejecución de un flujo de trabajo |
| **Actualizar mis datos** | Requiere iniciar sesión con GitHub, por lo que no se aplica | Disponible para cuentas de GitHub |
| **Sincronizar ahora** | Explica que desde la demostración no se publica nada | Inicia el flujo de trabajo de publicación |

Una instancia real puede incluir también la persona ficticia junto a los datos reales con `demo_user: true`, para que las personas vean un ejemplo.

Los roles de demostración se abren también con direcciones: `#/demo/person` y `#/demo/admin`, y `#/demo/admin/sync` lleva directamente a una pestaña. Véase [Direcciones](page:reference/addresses).
