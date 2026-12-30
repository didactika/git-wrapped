---
id: UC-014
name: installAsApp
title: Install as an app
actor: Person
package: Access
requirement: RF-014
entryPoints: "#/home (invitation card), top bar (Install app)"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-014 Install as an app

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/installAsApp/README.md) | [Design](../../../design/use-cases/installAsApp/README.md) | [Implementation](../../../implementation/use-cases/installAsApp/README.md) | [Tests](../../../implementation/use-cases/installAsApp/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Person |
| Package | Access |
| Goal | Install the site as an app from the browser and keep opening it in its own window, with the static files of the site kept on the device and no personal data. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-014 |
| Domain entities | Session, Configuration |

## Context

The site is a static page that people open many times a year. Installed as an app it opens in its own window, from an icon, and starts from the files kept on the device. The invitation is offered where it does not get in the way, and what the device keeps is limited to the static files of the site.

## Preconditions

- The site is served over HTTPS (or from localhost) and the browser supports web apps.
- The site is not already running as an installed app.

## Postconditions

- Success: The app is installed; it opens in its own window from the stored files; the install controls are hidden.
- Failure: The visitor keeps using the site in the browser; the invitation stays hidden for seven days or for good, and the entry in the top bar remains.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Signs in and touches the page. | Has registered the service worker, which stored the static files of the site, and has kept the install prompt of the browser. After the first interaction it shows the invitation card on the cover. |
| 2 | Selects **Install**. | Hands the install prompt of the browser to the visitor. |
| 3 | Confirms in the window of the browser. | The browser installs the app; the page hides the card and the entry. |
| 4 | Opens the app later. | Starts it from the stored files, asks the network first for the public configuration and shows the notice of no connection if there is none. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | The visitor selects **Not now** (or presses Escape). | The card is hidden for seven days; the answer is kept in the local storage of the browser. | Step 1 |
| A2 | 1 | The visitor selects **Don’t show this again**. | The card never returns; the entry in the top bar stays. | Step 1 |
| A3 | 1 | The browser gives no prompt and it is Safari on iPhone or iPad, Safari on a Mac or Firefox on Android. | The card offers **How to install** and opens a sheet with the steps (drawn for iPhone and iPad). | End |
| A4 | 1 | The browser is Firefox on a computer. | There is no card; the entry in the top bar opens a message that this browser does not install web apps. | End |
| A5 | 1 | The page already runs as an app, or the app is installed meanwhile. | No install control is shown. | End |
| A6 | 4 | There is no connection. | The page opens from the stored files and the stored public configuration; personal data and sign-in are not available and the notice says so. If the stored page is missing, the browser shows the offline page. | End |
| A7 | 4 | A new version of the site has been published. | The page shows **There is a new version** with **Update**. Nothing reloads by itself; choosing **Update** activates the new worker, reloads once and deletes the files of the previous version. | End |

## Business rules

| ID | Rule |
| --- | --- |
| RN-019 | The service worker stores only the static files listed when the site was built and the public configuration. Personal data, encrypted files, the index and summary, sign-in and key answers, other origins and requests with an `Authorization` header are never stored. |
| RN-042 | The invitation appears only on the cover of a signed-in person, after the first interaction, never on the sign-in screen or inside the story, and not when the page already runs as an app. |
| RN-021 | A new version of the site never replaces the running one by itself: it waits until the person chooses to update. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
