---
id: UC-007
name: manageSignInProviders
title: Manage sign-in providers
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-007 Manage sign-in providers — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/manageSignInProviders/README.md) | **Analysis** | [Design](../../../design/use-cases/manageSignInProviders/README.md) | [Implementation](../../../implementation/use-cases/manageSignInProviders/README.md) | [Tests](../../../implementation/use-cases/manageSignInProviders/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/manageSignInProviders/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| SignInScreen | boundary | The providers, their fields, the preview and the output. |
| ConfigurationController | control | Validates the entries being edited and builds the `auth` section. |
| SignInProvider | entity | A provider being edited. |
| Configuration | entity | The configuration that receives `auth`. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The preview uses the same rule as the login screen: only providers that are switched on and complete appear.
