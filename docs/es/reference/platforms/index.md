---
title: "Plataformas"
summary: "Las plataformas de git que lee git-wrapped, las cifras que aporta cada una y dónde se ofrece el inicio de sesión."
order: 15
---

Cada entrada de `sources` en `config/wrapped.yml` indica una plataforma con `type`. Un sitio puede combinar tantas fuentes como necesite. `git-wrapped sources list` muestra este catálogo y `git-wrapped init --platform <tipo>` escribe una configuración de ejemplo.

| Plataforma | `type` | Commits | Líneas | Lenguajes | Pull requests | Revisiones | Incidencias | Pipelines | Inicio de sesión |
|---|---|---|---|---|---|---|---|---|---|
| [GitHub](page:reference/platforms/github) | `github` | Sí | Exactas | Estimados | Sí | Sí | Sí | No | Sí (con el servicio) |
| [GitLab](page:reference/platforms/gitlab) | `gitlab` | Sí | Exactas | No | Sí | Sí | Sí | Sí | Sí (PKCE) |
| [Bitbucket Cloud](page:reference/platforms/bitbucket) | `bitbucket` | Sí | Exactas | Exactos | Sí | Sí | Sí | Sí | Sí (con el servicio) |
| [Bitbucket Server / Data Center](page:reference/platforms/bitbucket-server) | `bitbucket-server` | Sí | No | No | Sí | Sí | No | No | No |
| [Gitea](page:reference/platforms/gitea) | `gitea` | Sí | Exactas | Estimados | Sí | Sí | Sí | No | Sí (PKCE) |
| [Forgejo](page:reference/platforms/forgejo) | `forgejo` | Sí | Exactas | Estimados | Sí | Sí | Sí | No | Sí (PKCE) |
| [Codeberg](page:reference/platforms/codeberg) | `codeberg` | Sí | Exactas | Estimados | Sí | Sí | Sí | No | Sí (PKCE) |
| [Gogs](page:reference/platforms/gogs) | `gogs` | Sí | Exactas | Exactos | No | No | No | No | No |
| [Azure DevOps](page:reference/platforms/azure-devops) | `azure-devops` | Sí | Solo archivos | No | Sí | Sí | No | Sí | Sí (PKCE) |
| [SourceHut](page:reference/platforms/sourcehut) | `sourcehut` | Sí | Exactas | Exactos | No | No | No | No | No |
| [Gerrit](page:reference/platforms/gerrit) | `gerrit` | Sí | Exactas | Exactos | Sí | Sí | No | No | No |
| [Git (local)](page:reference/platforms/git) | `git` | Sí | Exactas | Exactos | No | No | No | No | No |
| [Git (dirección remota)](page:reference/platforms/git-remote) | `git-remote` | Sí | Exactas | Exactos | No | No | No | No | No |

Una cifra que una plataforma no aporta se omite en las pantallas que la muestran.

## Tokens

Los tokens se leen de variables de entorno, nunca del archivo de configuración. En una sincronización programada, defina en la tarea todas las variables que nombre cada fuente.
