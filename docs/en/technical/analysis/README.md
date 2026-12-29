---
id: ANA
status: reviewed
origin: code
sourceOfTruth: code
---

# Analysis

## Analysis classes

![Analysis classes](./class-diagram.svg)

Stereotypes: `<<boundary>>` interface, `<<control>>` coordination, `<<entity>>` domain information. A boundary talks only to a control, and a control to entities and other controls.

## Use-case realizations

| ID | Use case | Collaboration |
| --- | --- | --- |
| UC-001 | [Sign in](./use-cases/signIn/README.md) | [collaboration](./use-cases/signIn/collaboration.svg) |
| UC-002 | [View my Wrapped](./use-cases/viewMyWrapped/README.md) | [collaboration](./use-cases/viewMyWrapped/collaboration.svg) |
| UC-003 | [View my journey](./use-cases/viewJourney/README.md) | [collaboration](./use-cases/viewJourney/collaboration.svg) |
| UC-004 | [Update my data](./use-cases/updateMyData/README.md) | [collaboration](./use-cases/updateMyData/collaboration.svg) |
| UC-005 | [Review the team](./use-cases/reviewTeam/README.md) | [collaboration](./use-cases/reviewTeam/collaboration.svg) |
| UC-006 | [Choose the data](./use-cases/chooseData/README.md) | [collaboration](./use-cases/chooseData/collaboration.svg) |
| UC-007 | [Manage sign-in providers](./use-cases/manageSignInProviders/README.md) | [collaboration](./use-cases/manageSignInProviders/collaboration.svg) |
| UC-008 | [Apply the configuration changes](./use-cases/applyConfiguration/README.md) | [collaboration](./use-cases/applyConfiguration/collaboration.svg) |
| UC-009 | [Sync the site](./use-cases/syncSite/README.md) | [collaboration](./use-cases/syncSite/collaboration.svg) |
| UC-010 | [Collect the data and build the site](./use-cases/collectAndBuildSite/README.md) | [collaboration](./use-cases/collectAndBuildSite/collaboration.svg) |
| UC-011 | [Encrypt and publish private data](./use-cases/encryptAndPublishPrivateData/README.md) | [collaboration](./use-cases/encryptAndPublishPrivateData/collaboration.svg) |
| UC-012 | [Deliver my personal key](./use-cases/deliverPersonalKey/README.md) | [collaboration](./use-cases/deliverPersonalKey/collaboration.svg) |
| UC-013 | [Send reminders](./use-cases/sendReminders/README.md) | [collaboration](./use-cases/sendReminders/collaboration.svg) |
| UC-014 | [Install as an app](./use-cases/installAsApp/README.md) | [collaboration](./use-cases/installAsApp/collaboration.svg) |
| UC-015 | [Export the data to a database](./use-cases/exportData/README.md) | [collaboration](./use-cases/exportData/collaboration.svg) |
| UC-016 | [Design badges and archetypes](./use-cases/designBadges/README.md) | [collaboration](./use-cases/designBadges/collaboration.svg) |
| UC-017 | [Extend the site with a module](./use-cases/extendWithModules/README.md) | [collaboration](./use-cases/extendWithModules/collaboration.svg) |
| UC-018 | [Move to the new year](./use-cases/changeYear/README.md) | [collaboration](./use-cases/changeYear/collaboration.svg) |
