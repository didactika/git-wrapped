---
id: UC-014
name: installAsApp
title: Install as an app
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-014 Install as an app — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/installAsApp/README.md) | **Analysis** | [Design](../../../design/use-cases/installAsApp/README.md) | [Implementation](../../../implementation/use-cases/installAsApp/README.md) | [Tests](../../../implementation/use-cases/installAsApp/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/installAsApp/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| InstallCard | boundary | The invitation on the cover: Install (or How to install), Not now and Don’t show this again. |
| InstallEntry | boundary | The fixed **Install app** entry of the top bar, while the app can be installed. |
| InstallPolicy | control | Decides what the browser can offer (prompt, steps or a message) and when the card shows, from the browser, the route, the first interaction and the answers kept. |
| ShellKeeper | control | The service worker: keeps the static files of the build, answers page loads from them and asks the network first for the public configuration. |
| Configuration | entity | The public configuration (`data/config.json`) is the only data file that is kept. |
| Session | entity | Only a signed-in person on the cover is invited; signing out removes what the session left in the caches. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The invitation and the worker do not depend on each other: the worker makes the site installable and fast, the policy decides when to invite. What the worker may keep is decided by one set of pure rules that the worker, the sign-out cleanup and the build share, so a private path is never listed by the build, kept by the worker or left behind after signing out.
