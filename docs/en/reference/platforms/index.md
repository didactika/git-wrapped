---
title: "Platforms"
summary: "The git platforms that git-wrapped reads, the figures each one provides and where sign-in is offered."
order: 15
---

Each entry of `sources` in `config/wrapped.yml` names a platform with `type`. A site can combine as many sources as needed. `git-wrapped sources list` prints this catalogue, and `git-wrapped init --platform <type>` writes an example configuration.

| Platform | `type` | Commits | Lines | Languages | Pull requests | Reviews | Issues | Pipelines | Sign-in |
|---|---|---|---|---|---|---|---|---|---|
| [GitHub](page:reference/platforms/github) | `github` | Yes | Exact | Estimated | Yes | Yes | Yes | No | Yes (with the service) |
| [GitLab](page:reference/platforms/gitlab) | `gitlab` | Yes | Exact | No | Yes | Yes | Yes | Yes | Yes (PKCE) |
| [Bitbucket Cloud](page:reference/platforms/bitbucket) | `bitbucket` | Yes | Exact | Exact | Yes | Yes | Yes | Yes | Yes (with the service) |
| [Bitbucket Server / Data Center](page:reference/platforms/bitbucket-server) | `bitbucket-server` | Yes | No | No | Yes | Yes | No | No | No |
| [Gitea](page:reference/platforms/gitea) | `gitea` | Yes | Exact | Estimated | Yes | Yes | Yes | No | Yes (PKCE) |
| [Forgejo](page:reference/platforms/forgejo) | `forgejo` | Yes | Exact | Estimated | Yes | Yes | Yes | No | Yes (PKCE) |
| [Codeberg](page:reference/platforms/codeberg) | `codeberg` | Yes | Exact | Estimated | Yes | Yes | Yes | No | Yes (PKCE) |
| [Gogs](page:reference/platforms/gogs) | `gogs` | Yes | Exact | Exact | No | No | No | No | No |
| [Azure DevOps](page:reference/platforms/azure-devops) | `azure-devops` | Yes | Files only | No | Yes | Yes | No | Yes | Yes (PKCE) |
| [SourceHut](page:reference/platforms/sourcehut) | `sourcehut` | Yes | Exact | Exact | No | No | No | No | No |
| [Gerrit](page:reference/platforms/gerrit) | `gerrit` | Yes | Exact | Exact | Yes | Yes | No | No | No |
| [Git (local)](page:reference/platforms/git) | `git` | Yes | Exact | Exact | No | No | No | No | No |
| [Git (remote URL)](page:reference/platforms/git-remote) | `git-remote` | Yes | Exact | Exact | No | No | No | No | No |

A figure that a platform does not provide is left out of the screens that show it.

## Tokens

Tokens are read from environment variables, never from the configuration file. In a scheduled synchronisation, define in the job every variable that a source names.
