---
title: "Direcciones"
summary: "Las direcciones (la parte posterior a #) de cada pantalla del sitio y qué rol abre cada una."
order: 60
---

El sitio es una sola página. Sus pantallas se eligen con la parte de la dirección posterior a `#`. Una dirección que necesita sesión lleva a la pantalla de inicio de sesión y, cuando usted inicia sesión, le devuelve a ella.

| Dirección | Pantalla | Quién |
|---|---|---|
| `#/login` | Inicio de sesión | Cualquiera |
| `#/home` | Su portada | Miembros |
| `#/wrapped/<año>` | La historia de ese año. Sin año, la actual. | Miembros |
| `#/wrapped/<año>?s=<n>` | La historia de ese año, empezando en la pantalla `n` (contando desde 0) | Miembros |
| `#/journey` | Su trayectoria: línea de tiempo, tendencias y comparación | Miembros |
| `#/admin` | Administración, Panel | Administración |
| `#/admin/people` | Administración, Personas | Administración |
| `#/admin/people/<id>` | El panel de una persona; `#/admin/people/new` abre el asistente para añadir una persona | Administración |
| `#/admin/data` | Administración, Selección de datos | Administración |
| `#/admin/years` | Administración, Años | Administración |
| `#/admin/settings` | Administración, Ajustes y pantallas | Administración |
| `#/admin/studio` | Administración, Insignias y arquetipos; `#/admin/studio/new` y `#/admin/studio/new-archetype` abren el editor | Administración |
| `#/admin/signin` | Administración, Inicio de sesión; `#/admin/signin/new` abre el asistente para añadir un proveedor | Administración |
| `#/admin/sync` | Administración, Sincronizar | Administración |
| `#/admin/changes` | Administración, Cambios pendientes | Administración |
| `#u=<archivo>&k=<clave>` | Un enlace personal: abre el Wrapped de esa persona | Quien tenga el enlace |
| `#/demo/person`, `#/demo/admin` | Entrar con un rol de demostración (solo en sitios que ofrecen la demostración) | Cualquiera |
| `#/demo/person/<pantalla>`, `#/demo/admin/<página>` | El rol de demostración, yendo directamente a una pantalla, por ejemplo `#/demo/admin/sync` o `#/demo/person/wrapped/2026` | Cualquiera |

Cualquier otra dirección lleva al inicio. Sin el rol de persona (por ejemplo, una persona administradora que no es miembro de una instancia cifrada), las pantallas de persona llevan al área de administración, y un miembro que no es administrador y abre una dirección de administración vuelve a la portada.

La parte posterior a `#` nunca se envía al servidor. El código de un solo uso de un inicio de sesión regresa en la cadena de consulta de la página y se elimina de la barra de direcciones en cuanto se lee.
