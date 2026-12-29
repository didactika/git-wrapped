---
id: DES
status: reviewed
origin: code
sourceOfTruth: code
---

# Diseño

## Arquitectura

git-wrapped es un **sitio estático calculado por una compilación**. La compilación (`packages/cli`, con `packages/collect` y `packages/core`) se ejecuta donde están las credenciales y escribe archivos; el sitio (`packages/web`, Preact y Vite) lee esos archivos en el navegador; un **servicio de inicio de sesión** opcional (`auth/worker`) intercambia el código de GitHub por un token y entrega las claves personales. Las elecciones que hay detrás se registran como decisiones en la [carpeta de calidad](../quality/README.md).

| Capa | Paquete | Responsabilidad |
| --- | --- | --- |
| Presentación | `packages/web` | Vistas, reproductor de la historia, gráficos, inicio de sesión, administración, sonido. |
| Dominio | `packages/core` | Tipos, esquema de configuración, periodos, estadísticas, reglas, paquetes, cifrado, recordatorios, utilidades de seguridad. |
| Extensión | `packages/module-api` | `defineModule`, tipos, validación y utilidades de HTML, detalles y música de los módulos. |
| Recogida | `packages/collect` | El catálogo de plataformas está en `packages/core`; un recolector por plataforma (GitHub, GitLab, Bitbucket, Gitea y sus derivados, Gogs, Azure DevOps, SourceHut, Gerrit, git) y la unión de identidades. |
| Publicación | `packages/cli` | Órdenes, canalización, endurecimiento, token de GitHub App, archivos de claves. |
| Exportación (opcional) | `packages/analytics` | Modelo neutro de los datos y un escritor para Neo4j, MongoDB, MySQL y PostgreSQL. |
| Acceso | `auth/worker` | Intercambio de token y entrega de claves, como Worker de Cloudflare o contenedor. |
| Operación | `deploy`, `Dockerfile`, `action.yml` | Compose, Kubernetes, Helm, el script de sincronización y la Action. |

## Clases de diseño

![Clases de diseño](./class-diagram.svg)

## Componentes

![Componentes](./components/components.svg)

Los componentes, lo que usan y lo que requieren. El despliegue muestra dónde se ejecutan; este diagrama muestra cómo se ensamblan.

## Modelo de datos

![Modelo de datos](./data-model/data-model.svg)

No hay base de datos: los datos son archivos. Los de `data/` se publican; `keys.json` y `worker-accounts.json` se escriben fuera del sitio y no se publican nunca.

## Canalización de datos

![Canalización de datos](./pipeline/pipeline.svg)

## Capas de datos

![Capas de datos](./data-layers/data-layers.svg)

La capa **pública** contiene las contribuciones a repositorios públicos y se calcula en la compilación. La capa **personal** se calcula en el navegador de una persona con su propio token y vive solo en la pestaña. La capa **interna** une fuentes privadas en la compilación y se publica cifrada, con una clave por persona.

## Despliegue

![Despliegue](./deployment/deployment.svg)

## Realizaciones de casos de uso

| ID | Caso de uso | Secuencia |
| --- | --- | --- |
| UC-001 | [Iniciar sesión](./use-cases/signIn/README.md) | [sequence](./use-cases/signIn/sequence.svg), [sequence-gitlab](./use-cases/signIn/sequence-gitlab.svg), [sequence-platforms](./use-cases/signIn/sequence-platforms.svg) |
| UC-002 | [Ver mi Wrapped](./use-cases/viewMyWrapped/README.md) | [sequence](./use-cases/viewMyWrapped/sequence.svg) |
| UC-003 | [Ver mi trayectoria](./use-cases/viewJourney/README.md) | [sequence](./use-cases/viewJourney/sequence.svg) |
| UC-004 | [Actualizar mis datos](./use-cases/updateMyData/README.md) | [sequence](./use-cases/updateMyData/sequence.svg) |
| UC-005 | [Revisar al equipo](./use-cases/reviewTeam/README.md) | [sequence](./use-cases/reviewTeam/sequence.svg) |
| UC-006 | [Elegir los datos](./use-cases/chooseData/README.md) | [sequence](./use-cases/chooseData/sequence.svg) |
| UC-007 | [Administrar los proveedores de acceso](./use-cases/manageSignInProviders/README.md) | [sequence](./use-cases/manageSignInProviders/sequence.svg) |
| UC-008 | [Aplicar los cambios de configuración](./use-cases/applyConfiguration/README.md) | [sequence](./use-cases/applyConfiguration/sequence.svg) |
| UC-009 | [Sincronizar el sitio](./use-cases/syncSite/README.md) | [sequence](./use-cases/syncSite/sequence.svg) |
| UC-010 | [Recoger los datos y construir el sitio](./use-cases/collectAndBuildSite/README.md) | [sequence](./use-cases/collectAndBuildSite/sequence.svg) |
| UC-011 | [Cifrar y publicar datos privados](./use-cases/encryptAndPublishPrivateData/README.md) | [sequence](./use-cases/encryptAndPublishPrivateData/sequence.svg) |
| UC-012 | [Entregar mi clave personal](./use-cases/deliverPersonalKey/README.md) | [sequence](./use-cases/deliverPersonalKey/sequence.svg) |
| UC-013 | [Enviar recordatorios](./use-cases/sendReminders/README.md) | [sequence](./use-cases/sendReminders/sequence.svg) |
| UC-014 | [Instalar como app](./use-cases/installAsApp/README.md) | [sequence](./use-cases/installAsApp/sequence.svg) |
| UC-015 | [Exportar los datos a una base de datos](./use-cases/exportData/README.md) | [sequence](./use-cases/exportData/sequence.svg) |
| UC-016 | [Diseñar insignias y arquetipos](./use-cases/designBadges/README.md) | [sequence](./use-cases/designBadges/sequence.svg) |
| UC-017 | [Ampliar el sitio con un módulo](./use-cases/extendWithModules/README.md) | [sequence](./use-cases/extendWithModules/sequence.svg) |
| UC-018 | [Pasar al año nuevo](./use-cases/changeYear/README.md) | [sequence](./use-cases/changeYear/sequence.svg) |

## Configuración del proyecto

Véase [project-configuration.md](./project-configuration.md).
