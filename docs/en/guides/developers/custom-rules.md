---
title: "Custom rules"
summary: "Add your own badges and archetypes with a YAML file, try them in the studio and publish them."
order: 40
---

1. Try the badge in the administration area (see [Design badges](page:guides/administrators/design-badges)). It gives you the YAML.
2. Create the rules file, for example `config/rules.yml`, and paste the YAML. Give each badge a `name` and a `description` for each language of your site:

   ```yaml
   badges:
     - id: night-shift
       icon: moon
       rarity: auto
       name: { en: Night shift, es: Turno de noche }
       description: { en: At least 40 % of commits at night, es: Al menos el 40 % de commits de noche }
       when: { metric: nightPct, gte: 40 }
   ```

3. Point to it in `config/wrapped.yml`, with a path relative to the configuration file:

   ```yaml
   rules: rules.yml
   ```

4. Build or sync again. The file must lie inside the folder of the configuration file or the working folder, and it is limited to 1 MiB.

Your rules are added to the built-in ones. To replace them, add `replace_defaults: true`. The format is in [Rules](page:reference/rules).
