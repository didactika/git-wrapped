---
id: UC-001
name: signIn
title: Sign in
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-001 Sign in — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/signIn/README.md) | **Analysis** | [Design](../../../design/use-cases/signIn/README.md) | [Implementation](../../../implementation/use-cases/signIn/README.md) | [Tests](../../../implementation/use-cases/signIn/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/signIn/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| SignInScreen | boundary | Offers the providers, the demo roles and the personal link, and explains failures. |
| SignInController | control | Prepares and completes the sign-in, checks the state and decides the roles. |
| Session | entity | The sign-in of the tab: provider, login, expiry and access. |
| SignInProvider | entity | A configured way to sign in. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

How the token is exchanged for each provider, and where state and session are kept, is decided in design.
