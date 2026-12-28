---
title: "Reglas propias"
summary: "Añada sus propias insignias y arquetipos con un archivo YAML, pruébelos en el estudio y publíquelos."
order: 40
---

1. Pruebe la insignia en el área de administración (véase [Diseñar insignias](page:guides/administrators/design-badges)). Le da el YAML.
2. Cree el archivo de reglas, por ejemplo `config/rules.yml`, y pegue el YAML. Dé a cada insignia un `name` y una `description` para cada idioma de su sitio:

   ```yaml
   badges:
     - id: turno-de-noche
       icon: moon
       rarity: auto
       name: { en: Night shift, es: Turno de noche }
       description: { en: At least 40 % of commits at night, es: Al menos el 40 % de commits de noche }
       when: { metric: nightPct, gte: 40 }
   ```

3. Indíquelo en `config/wrapped.yml`, con una ruta relativa al archivo de configuración:

   ```yaml
   rules: rules.yml
   ```

4. Compile o sincronice de nuevo. El archivo debe estar dentro de la carpeta del archivo de configuración o de la carpeta de trabajo, y está limitado a 1 MiB.

Sus reglas se suman a las incluidas. Para sustituirlas, añada `replace_defaults: true`. El formato está en [Reglas](page:reference/rules).
