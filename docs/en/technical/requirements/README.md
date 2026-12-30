---
id: REQ
status: reviewed
origin: code
sourceOfTruth: code
---

# Requirements

## Index

- [Actors](./actors.md)
- [Requirements catalogue](./requirements.md)

## Use cases

<!-- rup-flow:use-cases:start -->

| ID | Use case | Actor | Package | Requirement | Analysis | Design | Implementation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UC-001 | [Sign in](./use-cases/signIn/README.md) | Person | Access | RF-001 | [card](../analysis/use-cases/signIn/README.md) | [card](../design/use-cases/signIn/README.md) | [card](../implementation/use-cases/signIn/README.md) |
| UC-002 | [View my Wrapped](./use-cases/viewMyWrapped/README.md) | Person | Wrapped | RF-002 | [card](../analysis/use-cases/viewMyWrapped/README.md) | [card](../design/use-cases/viewMyWrapped/README.md) | [card](../implementation/use-cases/viewMyWrapped/README.md) |
| UC-003 | [View my journey](./use-cases/viewJourney/README.md) | Person | Wrapped | RF-003 | [card](../analysis/use-cases/viewJourney/README.md) | [card](../design/use-cases/viewJourney/README.md) | [card](../implementation/use-cases/viewJourney/README.md) |
| UC-004 | [Update my data](./use-cases/updateMyData/README.md) | Person | Wrapped | RF-004 | [card](../analysis/use-cases/updateMyData/README.md) | [card](../design/use-cases/updateMyData/README.md) | [card](../implementation/use-cases/updateMyData/README.md) |
| UC-005 | [Review the team](./use-cases/reviewTeam/README.md) | Administrator | Administration | RF-005 | [card](../analysis/use-cases/reviewTeam/README.md) | [card](../design/use-cases/reviewTeam/README.md) | [card](../implementation/use-cases/reviewTeam/README.md) |
| UC-006 | [Choose the data](./use-cases/chooseData/README.md) | Administrator | Administration | RF-006, RF-008, RF-019 | [card](../analysis/use-cases/chooseData/README.md) | [card](../design/use-cases/chooseData/README.md) | [card](../implementation/use-cases/chooseData/README.md) |
| UC-007 | [Manage sign-in providers](./use-cases/manageSignInProviders/README.md) | Administrator | Administration | RF-007, RF-008 | [card](../analysis/use-cases/manageSignInProviders/README.md) | [card](../design/use-cases/manageSignInProviders/README.md) | [card](../implementation/use-cases/manageSignInProviders/README.md) |
| UC-008 | [Apply the configuration changes](./use-cases/applyConfiguration/README.md) | Administrator | Administration | RF-008 | [card](../analysis/use-cases/applyConfiguration/README.md) | [card](../design/use-cases/applyConfiguration/README.md) | [card](../implementation/use-cases/applyConfiguration/README.md) |
| UC-009 | [Sync the site](./use-cases/syncSite/README.md) | Administrator | Administration | RF-009 | [card](../analysis/use-cases/syncSite/README.md) | [card](../design/use-cases/syncSite/README.md) | [card](../implementation/use-cases/syncSite/README.md) |
| UC-010 | [Collect the data and build the site](./use-cases/collectAndBuildSite/README.md) | Scheduler | Publication | RF-010, RF-019 | [card](../analysis/use-cases/collectAndBuildSite/README.md) | [card](../design/use-cases/collectAndBuildSite/README.md) | [card](../implementation/use-cases/collectAndBuildSite/README.md) |
| UC-011 | [Encrypt and publish private data](./use-cases/encryptAndPublishPrivateData/README.md) | Scheduler | Publication | RF-011 | [card](../analysis/use-cases/encryptAndPublishPrivateData/README.md) | [card](../design/use-cases/encryptAndPublishPrivateData/README.md) | [card](../implementation/use-cases/encryptAndPublishPrivateData/README.md) |
| UC-012 | [Deliver my personal key](./use-cases/deliverPersonalKey/README.md) | Person | Access | RF-013 | [card](../analysis/use-cases/deliverPersonalKey/README.md) | [card](../design/use-cases/deliverPersonalKey/README.md) | [card](../implementation/use-cases/deliverPersonalKey/README.md) |
| UC-013 | [Send reminders](./use-cases/sendReminders/README.md) | Scheduler | Publication | RF-012 | [card](../analysis/use-cases/sendReminders/README.md) | [card](../design/use-cases/sendReminders/README.md) | [card](../implementation/use-cases/sendReminders/README.md) |
| UC-014 | [Install as an app](./use-cases/installAsApp/README.md) | Person | Access | RF-014 | [card](../analysis/use-cases/installAsApp/README.md) | [card](../design/use-cases/installAsApp/README.md) | [card](../implementation/use-cases/installAsApp/README.md) |
| UC-015 | [Export the data to a database](./use-cases/exportData/README.md) | Administrator, Scheduler | Publication | RF-015 | [card](../analysis/use-cases/exportData/README.md) | [card](../design/use-cases/exportData/README.md) | [card](../implementation/use-cases/exportData/README.md) |
| UC-016 | [Design badges and archetypes](./use-cases/designBadges/README.md) | Administrator | Administration | RF-016, RF-008 | [card](../analysis/use-cases/designBadges/README.md) | [card](../design/use-cases/designBadges/README.md) | [card](../implementation/use-cases/designBadges/README.md) |
| UC-017 | [Extend the site with a module](./use-cases/extendWithModules/README.md) | Administrator | Publication | RF-017 | [card](../analysis/use-cases/extendWithModules/README.md) | [card](../design/use-cases/extendWithModules/README.md) | [card](../implementation/use-cases/extendWithModules/README.md) |
| UC-018 | [Move to the new year](./use-cases/changeYear/README.md) | Scheduler | Publication | RF-018 | [card](../analysis/use-cases/changeYear/README.md) | [card](../design/use-cases/changeYear/README.md) | [card](../implementation/use-cases/changeYear/README.md) |
| UC-019 | [Choose the published years](./use-cases/chooseYears/README.md) | Administrator | Administration | RF-020 | [card](../analysis/use-cases/chooseYears/README.md) | [card](../design/use-cases/chooseYears/README.md) | [card](../implementation/use-cases/chooseYears/README.md) |
| UC-020 | [Keep the closed years](./use-cases/keepClosedYears/README.md) | Scheduler | Publication | RF-021 | [card](../analysis/use-cases/keepClosedYears/README.md) | [card](../design/use-cases/keepClosedYears/README.md) | [card](../implementation/use-cases/keepClosedYears/README.md) |
| UC-021 | [Announce an opened year](./use-cases/announceYear/README.md) | Scheduler | Publication | RF-022 | [card](../analysis/use-cases/announceYear/README.md) | [card](../design/use-cases/announceYear/README.md) | [card](../implementation/use-cases/announceYear/README.md) |
| UC-022 | [Save the settings](./use-cases/saveSettings/README.md) | Administrator | Administration | RF-023 | [card](../analysis/use-cases/saveSettings/README.md) | [card](../design/use-cases/saveSettings/README.md) | [card](../implementation/use-cases/saveSettings/README.md) |

### Use-case diagram

![Use cases](./use-case-overview.svg)

### By actor

#### Administrator

![Administrator](./use-cases-administrator.svg)

#### Person

![Person](./use-cases-person.svg)

#### Scheduler

![Scheduler](./use-cases-scheduler.svg)

<!-- rup-flow:use-cases:end -->

Each use case has a card with its flows, a specification (a statechart) and wireframes. The cards of analysis, design and implementation are linked from the table.
