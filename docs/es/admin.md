# Administración

Las personas administradoras ven **Administración** tras iniciar sesión. Una cuenta es administradora cuando su usuario figura en `admins` en la configuración (`usuario` para GitHub, `servidor/usuario` para GitLab) o cuando el servicio de claves así lo indica. Quien además es administrador alterna entre **Mi Wrapped** y **Administración** en la barra superior.

En la demostración, **Entrar como administración (demostración)** abre la misma área sobre una organización sintética. Allí no se guarda nada.

El área tiene cinco pestañas: **Resumen**, **Selección de datos**, **Insignias y arquetipos**, **Inicio de sesión** y **Sincronizar**. Las pestañas que editan la configuración terminan en el mismo panel: el YAML que se aplicará, con tres formas de aplicarlo.

- **Copiar** o **Descargar** el YAML y pegarlo en `config/wrapped.yml`.
- **Abrir una solicitud de cambios**: con su propia sesión de GitHub, la página crea una rama, modifica el archivo de configuración del repositorio indicado en `repository` y abre una solicitud de cambios (pull request). No se fusiona nada sin su revisión. La primera vez, GitHub pide aprobar el permiso `repo`.

## Resumen

Todas las personas que han contribuido a los proyectos seleccionados, activas, pasadas u ocasionales. Filtre por proyecto, por mes de inicio y por nombre (la búsqueda sugiere nombres mientras escribe). Muestra totales, commits por mes y una tabla ordenable con paginación. Seleccione un mes o una persona para ver el detalle en el panel junto a la lista; las flechas del panel pasan al elemento anterior o siguiente. Las personas se ordenan alfabéticamente. El volumen de commits no mide el valor del trabajo de nadie, por lo que no hay clasificación.

## Selección de datos

Elija el periodo (año natural, últimos 12 meses, o desde cualquier día y mes hacia atrás cualquier número de meses), el día en que se genera el Wrapped, si se leen solo repositorios públicos o todo, la organización de GitHub, el servidor y los grupos de GitLab, los patrones de inclusión y exclusión, y si se incluyen repositorios archivados y forks. Cada campo se valida mientras escribe. La página comprueba el resultado con el mismo esquema que usa la compilación.

## Estudio de insignias y arquetipos

Elija una métrica, una condición y un valor. El estudio muestra cuántas personas de la instancia ganarían la insignia, la rareza resultante y el YAML que debe colocar en su archivo de reglas. Véase [Reglas](rules.md).

## Inicio de sesión

Decida qué botones de acceso muestra la pantalla de inicio. Cada proveedor puede activarse o desactivarse, renombrarse (el texto de su botón), subirse o bajarse y quitarse. Añada un GitLab propio con su servidor y su identificador de cliente, o añada GitHub con la dirección de su servicio de acceso. Los campos se validan mientras escribe, **Comprobar conexión** verifica que una dirección responde y **Así se verá el acceso** muestra los botones. La página indica además la dirección de redirección que debe registrarse en la aplicación de cada proveedor. En la pantalla de inicio solo aparecen los proveedores activados y completos; si no hay ninguno configurado, la pantalla lo indica a las personas administradoras.

## Sincronizar

**Sincronizar ahora** inicia el flujo de publicación (`workflow_dispatch`) del repositorio indicado en `repository` y `workflow`, con su propia cuenta de GitHub. Requiere permiso de escritura en el repositorio; la primera vez, GitHub pide aprobar el permiso `repo`.

## Recordatorios

Defina `publish_on` y ejecute `git-wrapped reminders` en un flujo programado para recibir avisos 30, 14, 7, 3, 2 y 1 días antes.
