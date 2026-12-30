---
id: MAP
status: reviewed
origin: code
sourceOfTruth: code
---

# Mapa del código

## Paquetes

| Carpeta | Contenido |
| --- | --- |
| `packages/core` | Dominio: tipos, configuración, periodos, estadísticas, reglas, paquetes, cifrado, recordatorios, utilidades de seguridad, datos sintéticos. |
| `packages/collect` | Un recolector por cada plataforma del catálogo (`packages/core/src/platforms.ts`) y la unión de identidades. |
| `packages/cli` | La orden `git-wrapped`, la canalización, el endurecimiento, los archivos de claves y el token de GitHub App. |
| `packages/web` | El sitio: `views`, `auth`, `story`, `stats`, `charts`, `audio`, `ui`, `locales`. |
| `auth/worker` | El servicio de inicio de sesión: `index.ts` (lógica), `server.ts` (servidor Node), `ratelimit.ts`. |
| `deploy`, `Dockerfile`, `action.yml`, `.github/workflows` | Compose, Kubernetes, Helm, el script de sincronización, la Action y la integración continua. |

## Elementos del modelo

| Elemento del modelo | Tipo | Ubicación en el código |
| --- | --- | --- |
| Person | entidad | `packages/core/src/types.ts:18` |
| Account | entidad | `packages/core/src/types.ts:6` |
| ActivityEvent | entidad | `packages/core/src/types.ts:28` |
| CommitEvent | entidad | `packages/core/src/types.ts:28` |
| PullEvent | entidad | `packages/core/src/types.ts:42` |
| ReviewEvent | entidad | `packages/core/src/types.ts:56` |
| IssueEvent | entidad | `packages/core/src/types.ts:65` |
| PipelineEvent | entidad | `packages/core/src/types.ts:72` |
| Period | entidad | `packages/core/src/types.ts:121` |
| Wrapped | entidad | `packages/core/src/bundle.ts:46` |
| Statistics | entidad | `packages/core/src/stats.ts:38` |
| Archetype | entidad | `packages/core/src/rules.ts:88` |
| Badge | entidad | `packages/core/src/rules.ts:87` |
| RulePack | entidad | `packages/core/src/rules.ts:90` |
| ModuleData | entidad | `packages/module-api/src/types.ts:105` |
| Source | entidad | `packages/core/src/config.ts:60` |
| PersonalKey | entidad | `packages/cli/src/auth.ts:13` |
| Configuration | entidad | `packages/core/src/config.ts:212` |
| SignInProvider | entidad | `packages/web/src/types.ts:4` |
| Session | entidad | `packages/web/src/auth/session.ts:8` |
| Reminder | entidad | `packages/core/src/reminders.ts:27` |
| PersonFile | formato de archivo | `packages/web/src/types.ts:39` |
| PublicConfig | formato de archivo | `packages/web/src/types.ts:16` |
| SummaryRow | formato de archivo | `packages/cli/src/pipeline.ts:212` |

## Casos de uso

| Caso de uso | Entrada principal | Ficha |
| --- | --- | --- |
| UC-001 Iniciar sesión | `packages/web/src/App.tsx:43` | [signIn](./use-cases/signIn/README.md) |
| UC-002 Ver mi Wrapped | `packages/web/src/views/PersonHome.tsx:16` | [viewMyWrapped](./use-cases/viewMyWrapped/README.md) |
| UC-003 Ver mi trayectoria | `packages/web/src/views/Journey.tsx:12` | [viewJourney](./use-cases/viewJourney/README.md) |
| UC-004 Actualizar mis datos | `packages/web/src/views/home/UpdateCard.tsx:12` | [updateMyData](./use-cases/updateMyData/README.md) |
| UC-005 Revisar al equipo | `packages/web/src/views/admin/People.tsx:20` | [reviewTeam](./use-cases/reviewTeam/README.md) |
| UC-006 Elegir los datos | `packages/web/src/views/admin/DataPage.tsx:30` | [chooseData](./use-cases/chooseData/README.md) |
| UC-007 Administrar los proveedores de acceso | `packages/web/src/views/admin/SignInPage.tsx:38` | [manageSignInProviders](./use-cases/manageSignInProviders/README.md) |
| UC-008 Aplicar los cambios de configuración | `packages/web/src/views/admin/Changes.tsx:50` | [applyConfiguration](./use-cases/applyConfiguration/README.md) |
| UC-009 Sincronizar el sitio | `packages/web/src/views/admin/SyncPage.tsx:19` | [syncSite](./use-cases/syncSite/README.md) |
| UC-010 Recoger los datos y construir el sitio | `packages/cli/src/cli.ts:90` | [collectAndBuildSite](./use-cases/collectAndBuildSite/README.md) |
| UC-011 Cifrar y publicar datos privados | `packages/cli/src/pipeline.ts:308` | [encryptAndPublishPrivateData](./use-cases/encryptAndPublishPrivateData/README.md) |
| UC-012 Entregar mi clave personal | `packages/web/src/auth/access.ts:7` | [deliverPersonalKey](./use-cases/deliverPersonalKey/README.md) |
| UC-013 Enviar recordatorios | `packages/cli/src/cli.ts:103` | [sendReminders](./use-cases/sendReminders/README.md) |
| UC-014 Instalar como app | `packages/web/src/pwa/Layer.tsx:14` | [installAsApp](./use-cases/installAsApp/README.md) |
| UC-015 Exportar los datos a una base de datos | `packages/cli/src/export.ts:18` | [exportData](./use-cases/exportData/README.md) |
| UC-016 Diseñar insignias y arquetipos | `packages/web/src/views/admin/Studio.tsx:23` | [designBadges](./use-cases/designBadges/README.md) |
| UC-017 Ampliar el sitio con un módulo | `packages/module-api/src/define.ts:11` | [extendWithModules](./use-cases/extendWithModules/README.md) |
| UC-018 Pasar al año nuevo | `packages/core/src/period.ts:31` | [changeYear](./use-cases/changeYear/README.md) |
| UC-019 Elegir los años publicados | `packages/web/src/views/admin/YearsPage.tsx:16` | [chooseYears](./use-cases/chooseYears/README.md) |
| UC-020 Conservar los años cerrados | `packages/cli/src/archive.ts:212` | [keepClosedYears](./use-cases/keepClosedYears/README.md) |
| UC-021 Anunciar un año abierto | `packages/cli/src/notify.ts:147` | [announceYear](./use-cases/announceYear/README.md) |
| UC-022 Guardar los ajustes | `auth/worker/src/admin.ts:78` | [saveSettings](./use-cases/saveSettings/README.md) |

## Reglas de negocio

Cada regla del [modelo de dominio](../domain/README.md#reglas-de-negocio) nombra la función que la aplica.
