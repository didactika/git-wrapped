# Administración

Abra **Administración** en la cabecera.

En una instancia demo es un entorno de prueba: nada de lo que cambie se guarda. En una instancia real, las mismas pantallas construyen la configuración, y se guarda haciendo commit de `config/wrapped.yml` en su repositorio, con lo que obtiene historial y revisión.

## Selección de datos

Elija el periodo (año natural, últimos 12 meses, o desde cualquier día y mes hacia atrás durante los meses que desee), el día en que se genera el Wrapped, si se leen solo repositorios públicos o todo, la organización de GitHub, el servidor y los grupos de GitLab, los patrones de inclusión y exclusión, y si se incluyen repositorios archivados y forks. La página valida el resultado con el mismo esquema que usa la compilación y muestra el YAML para copiar.

## Panel

**Panel** lista a toda persona que haya contribuido a los proyectos elegidos, ya sea activa, pasada o puntual. Filtre por proyecto, por mes de inicio y por persona. Muestra totales, commits por mes y una tabla. Las personas se ordenan alfabéticamente. El volumen de commits no mide el valor del trabajo de nadie, por lo que no hay clasificación.

## Estudio de insignias y arquetipos

Elija una métrica, una condición y un valor. El estudio muestra cuántas personas de la instancia ganarían la insignia, la rareza que resulta y el YAML que debe añadir a su archivo de reglas. Véase [Reglas](rules.md).

## Avisos

Defina `publish_on` y ejecute `git-wrapped reminders` en un flujo programado para recibir avisos 30, 14, 7, 3, 2 y 1 días antes.