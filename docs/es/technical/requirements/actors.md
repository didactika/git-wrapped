---
id: ACT
status: reviewed
origin: code
sourceOfTruth: code
---

# Actores

| Actor | Tipo | Objetivo | Casos de uso relacionados |
| --- | --- | --- | --- |
| Persona | Principal | Ver su propio resumen del año, sus años y estadísticas, y actualizarlos. | UC-001, UC-002, UC-003, UC-004, UC-012 |
| Administrador | Principal | Saber quién forma parte de la instancia, elegir los datos y las insignias, decidir cómo se inicia sesión y publicar de nuevo. | UC-001, UC-005, UC-006, UC-007, UC-008, UC-009, UC-015, UC-016, UC-017, UC-022 |
| Planificador | Principal (sistema) | Construir y publicar el sitio de forma programada: una GitHub Action, el contenedor o CronJob de sincronización, o una línea de órdenes. | UC-010, UC-011, UC-013, UC-015, UC-018, UC-021 |
| GitHub | Secundario (sistema) | Identifica cuentas, responde al código de acceso y proporciona la actividad que se lee. | UC-001, UC-004, UC-008, UC-009, UC-010, UC-012 |
| GitLab | Secundario (sistema) | Identifica cuentas con PKCE y proporciona la actividad de los grupos. | UC-001, UC-010, UC-012 |
| Otras plataformas de git | Secundario (sistema) | Bitbucket, Gitea, Forgejo, Codeberg, Gogs, Azure DevOps, SourceHut, Gerrit y servidores git: proporcionan la actividad y, cuando lo permiten, identifican cuentas. | UC-001, UC-010, UC-012 |
| Servicio de inicio de sesión | Secundario (sistema) | Intercambia el código de GitHub por un token y entrega las claves personales. | UC-001, UC-012 |
