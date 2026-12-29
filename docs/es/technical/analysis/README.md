---
id: ANA
status: reviewed
origin: code
sourceOfTruth: code
---

# Análisis

## Clases de análisis

![Clases de análisis](./class-diagram.svg)

Estereotipos: `<<boundary>>` interfaz, `<<control>>` coordinación, `<<entity>>` información de dominio. Un boundary habla solo con un control, y un control con entidades y otros controles.

## Realizaciones de casos de uso

| ID | Caso de uso | Colaboración |
| --- | --- | --- |
| UC-001 | [Iniciar sesión](./use-cases/signIn/README.md) | [collaboration](./use-cases/signIn/collaboration.svg) |
| UC-002 | [Ver mi Wrapped](./use-cases/viewMyWrapped/README.md) | [collaboration](./use-cases/viewMyWrapped/collaboration.svg) |
| UC-003 | [Ver mi trayectoria](./use-cases/viewJourney/README.md) | [collaboration](./use-cases/viewJourney/collaboration.svg) |
| UC-004 | [Actualizar mis datos](./use-cases/updateMyData/README.md) | [collaboration](./use-cases/updateMyData/collaboration.svg) |
| UC-005 | [Revisar al equipo](./use-cases/reviewTeam/README.md) | [collaboration](./use-cases/reviewTeam/collaboration.svg) |
| UC-006 | [Elegir los datos](./use-cases/chooseData/README.md) | [collaboration](./use-cases/chooseData/collaboration.svg) |
| UC-007 | [Administrar los proveedores de acceso](./use-cases/manageSignInProviders/README.md) | [collaboration](./use-cases/manageSignInProviders/collaboration.svg) |
| UC-008 | [Aplicar los cambios de configuración](./use-cases/applyConfiguration/README.md) | [collaboration](./use-cases/applyConfiguration/collaboration.svg) |
| UC-009 | [Sincronizar el sitio](./use-cases/syncSite/README.md) | [collaboration](./use-cases/syncSite/collaboration.svg) |
| UC-010 | [Recoger los datos y construir el sitio](./use-cases/collectAndBuildSite/README.md) | [collaboration](./use-cases/collectAndBuildSite/collaboration.svg) |
| UC-011 | [Cifrar y publicar datos privados](./use-cases/encryptAndPublishPrivateData/README.md) | [collaboration](./use-cases/encryptAndPublishPrivateData/collaboration.svg) |
| UC-012 | [Entregar mi clave personal](./use-cases/deliverPersonalKey/README.md) | [collaboration](./use-cases/deliverPersonalKey/collaboration.svg) |
| UC-013 | [Enviar recordatorios](./use-cases/sendReminders/README.md) | [collaboration](./use-cases/sendReminders/collaboration.svg) |
| UC-014 | [Instalar como app](./use-cases/installAsApp/README.md) | [collaboration](./use-cases/installAsApp/collaboration.svg) |
| UC-015 | [Exportar los datos a una base de datos](./use-cases/exportData/README.md) | [collaboration](./use-cases/exportData/collaboration.svg) |
| UC-016 | [Diseñar insignias y arquetipos](./use-cases/designBadges/README.md) | [collaboration](./use-cases/designBadges/collaboration.svg) |
| UC-017 | [Ampliar el sitio con un módulo](./use-cases/extendWithModules/README.md) | [collaboration](./use-cases/extendWithModules/collaboration.svg) |
| UC-018 | [Pasar al año nuevo](./use-cases/changeYear/README.md) | [collaboration](./use-cases/changeYear/collaboration.svg) |
