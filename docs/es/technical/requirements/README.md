---
id: REQ
status: reviewed
origin: code
sourceOfTruth: code
---

# Requisitos

## Índice

- [Actores](./actors.md)
- [Catálogo de requisitos](./requirements.md)

## Casos de uso

<!-- rup-flow:use-cases:start -->

| ID | Caso de uso | Actor | Paquete | Requisito | Análisis | Diseño | Implementación |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UC-001 | [Iniciar sesión](./use-cases/signIn/README.md) | Persona | Acceso | RF-001 | [ficha](../analysis/use-cases/signIn/README.md) | [ficha](../design/use-cases/signIn/README.md) | [ficha](../implementation/use-cases/signIn/README.md) |
| UC-002 | [Ver mi Wrapped](./use-cases/viewMyWrapped/README.md) | Persona | Wrapped | RF-002 | [ficha](../analysis/use-cases/viewMyWrapped/README.md) | [ficha](../design/use-cases/viewMyWrapped/README.md) | [ficha](../implementation/use-cases/viewMyWrapped/README.md) |
| UC-003 | [Ver mi trayectoria](./use-cases/viewJourney/README.md) | Persona | Wrapped | RF-003 | [ficha](../analysis/use-cases/viewJourney/README.md) | [ficha](../design/use-cases/viewJourney/README.md) | [ficha](../implementation/use-cases/viewJourney/README.md) |
| UC-004 | [Actualizar mis datos](./use-cases/updateMyData/README.md) | Persona | Wrapped | RF-004 | [ficha](../analysis/use-cases/updateMyData/README.md) | [ficha](../design/use-cases/updateMyData/README.md) | [ficha](../implementation/use-cases/updateMyData/README.md) |
| UC-005 | [Revisar al equipo](./use-cases/reviewTeam/README.md) | Administrador | Administración | RF-005 | [ficha](../analysis/use-cases/reviewTeam/README.md) | [ficha](../design/use-cases/reviewTeam/README.md) | [ficha](../implementation/use-cases/reviewTeam/README.md) |
| UC-006 | [Elegir los datos](./use-cases/chooseData/README.md) | Administrador | Administración | RF-006, RF-008, RF-019 | [ficha](../analysis/use-cases/chooseData/README.md) | [ficha](../design/use-cases/chooseData/README.md) | [ficha](../implementation/use-cases/chooseData/README.md) |
| UC-007 | [Administrar los proveedores de acceso](./use-cases/manageSignInProviders/README.md) | Administrador | Administración | RF-007, RF-008 | [ficha](../analysis/use-cases/manageSignInProviders/README.md) | [ficha](../design/use-cases/manageSignInProviders/README.md) | [ficha](../implementation/use-cases/manageSignInProviders/README.md) |
| UC-008 | [Aplicar los cambios de configuración](./use-cases/applyConfiguration/README.md) | Administrador | Administración | RF-008 | [ficha](../analysis/use-cases/applyConfiguration/README.md) | [ficha](../design/use-cases/applyConfiguration/README.md) | [ficha](../implementation/use-cases/applyConfiguration/README.md) |
| UC-009 | [Sincronizar el sitio](./use-cases/syncSite/README.md) | Administrador | Administración | RF-009 | [ficha](../analysis/use-cases/syncSite/README.md) | [ficha](../design/use-cases/syncSite/README.md) | [ficha](../implementation/use-cases/syncSite/README.md) |
| UC-010 | [Recoger los datos y construir el sitio](./use-cases/collectAndBuildSite/README.md) | Planificador | Publicación | RF-010, RF-019 | [ficha](../analysis/use-cases/collectAndBuildSite/README.md) | [ficha](../design/use-cases/collectAndBuildSite/README.md) | [ficha](../implementation/use-cases/collectAndBuildSite/README.md) |
| UC-011 | [Cifrar y publicar datos privados](./use-cases/encryptAndPublishPrivateData/README.md) | Planificador | Publicación | RF-011 | [ficha](../analysis/use-cases/encryptAndPublishPrivateData/README.md) | [ficha](../design/use-cases/encryptAndPublishPrivateData/README.md) | [ficha](../implementation/use-cases/encryptAndPublishPrivateData/README.md) |
| UC-012 | [Entregar mi clave personal](./use-cases/deliverPersonalKey/README.md) | Persona | Acceso | RF-013 | [ficha](../analysis/use-cases/deliverPersonalKey/README.md) | [ficha](../design/use-cases/deliverPersonalKey/README.md) | [ficha](../implementation/use-cases/deliverPersonalKey/README.md) |
| UC-013 | [Enviar recordatorios](./use-cases/sendReminders/README.md) | Planificador | Publicación | RF-012 | [ficha](../analysis/use-cases/sendReminders/README.md) | [ficha](../design/use-cases/sendReminders/README.md) | [ficha](../implementation/use-cases/sendReminders/README.md) |
| UC-014 | [Instalar como app](./use-cases/installAsApp/README.md) | Persona | Acceso | RF-014 | [ficha](../analysis/use-cases/installAsApp/README.md) | [ficha](../design/use-cases/installAsApp/README.md) | [ficha](../implementation/use-cases/installAsApp/README.md) |
| UC-015 | [Exportar los datos a una base de datos](./use-cases/exportData/README.md) | Administrador, Planificador | Publicación | RF-015 | [ficha](../analysis/use-cases/exportData/README.md) | [ficha](../design/use-cases/exportData/README.md) | [ficha](../implementation/use-cases/exportData/README.md) |
| UC-016 | [Diseñar insignias y arquetipos](./use-cases/designBadges/README.md) | Administrador | Administración | RF-016, RF-008 | [ficha](../analysis/use-cases/designBadges/README.md) | [ficha](../design/use-cases/designBadges/README.md) | [ficha](../implementation/use-cases/designBadges/README.md) |
| UC-017 | [Ampliar el sitio con un módulo](./use-cases/extendWithModules/README.md) | Administrador | Publicación | RF-017 | [ficha](../analysis/use-cases/extendWithModules/README.md) | [ficha](../design/use-cases/extendWithModules/README.md) | [ficha](../implementation/use-cases/extendWithModules/README.md) |
| UC-018 | [Pasar al año nuevo](./use-cases/changeYear/README.md) | Planificador | Publicación | RF-018 | [ficha](../analysis/use-cases/changeYear/README.md) | [ficha](../design/use-cases/changeYear/README.md) | [ficha](../implementation/use-cases/changeYear/README.md) |
| UC-019 | [Elegir los años publicados](./use-cases/chooseYears/README.md) | Administrador | Administración | RF-020 | [ficha](../analysis/use-cases/chooseYears/README.md) | [ficha](../design/use-cases/chooseYears/README.md) | [ficha](../implementation/use-cases/chooseYears/README.md) |
| UC-020 | [Conservar los años cerrados](./use-cases/keepClosedYears/README.md) | Planificador | Publicación | RF-021 | [ficha](../analysis/use-cases/keepClosedYears/README.md) | [ficha](../design/use-cases/keepClosedYears/README.md) | [ficha](../implementation/use-cases/keepClosedYears/README.md) |
| UC-021 | [Anunciar un año abierto](./use-cases/announceYear/README.md) | Planificador | Publicación | RF-022 | [ficha](../analysis/use-cases/announceYear/README.md) | [ficha](../design/use-cases/announceYear/README.md) | [ficha](../implementation/use-cases/announceYear/README.md) |
| UC-022 | [Guardar los ajustes](./use-cases/saveSettings/README.md) | Administrador | Administración | RF-023 | [ficha](../analysis/use-cases/saveSettings/README.md) | [ficha](../design/use-cases/saveSettings/README.md) | [ficha](../implementation/use-cases/saveSettings/README.md) |

### Diagrama de casos de uso

![Casos de uso](./use-case-overview.svg)

### Por actor

#### Administrador

![Administrador](./use-cases-administrador.svg)

#### Persona

![Persona](./use-cases-persona.svg)

#### Planificador

![Planificador](./use-cases-planificador.svg)

<!-- rup-flow:use-cases:end -->

Cada caso de uso tiene una ficha con sus flujos, una especificación (un diagrama de estados) y prototipos de interfaz. Las fichas de análisis, diseño e implementación están enlazadas desde la tabla.
