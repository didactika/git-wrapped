---
title: "Ediciones"
summary: "Qué muestran las ediciones Community y Team y cómo dar datos de impacto a la edición Team."
order: 35
---

La edición se establece con `edition` en la configuración, y `git-wrapped demo --team` crea la demostración de la edición Team.

| | Community | Team |
|---|---|---|
| Historia, ritmo, código, colaboración, arquetipo e insignias | Sí | Sí |
| Pantallas de impacto: Personas alcanzadas, Alcance en el mundo, Su plugin más usado, Su código no duerme | No | Para cada persona con datos de impacto |
| Insignias de equipo, como Cosmopolita y Aula magna | No | Sí |

Las cifras de impacto no proceden de git. Un proveedor las escribe en un archivo JSON que asigna a cada persona su audiencia (cuentas, docentes, estudiantes), su alcance (sitios, países, cursos, acciones), su plugin más usado y su primer y último uso. `impact` en la configuración apunta a ese archivo. El formato está en [Datos de impacto](page:reference/configuration#datos-de-impacto).

Una persona sin entrada en el archivo no recibe las pantallas de impacto, y el resto de su Wrapped no cambia.
