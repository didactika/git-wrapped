---
id: UC-012
name: deliverPersonalKey
title: Deliver my personal key
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-012 Deliver my personal key — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/deliverPersonalKey/README.md) | **Analysis** | [Design](../../../design/use-cases/deliverPersonalKey/README.md) | [Implementation](../../../implementation/use-cases/deliverPersonalKey/README.md) | [Tests](../../../implementation/use-cases/deliverPersonalKey/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/deliverPersonalKey/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| SignInService | boundary | The `/key` endpoint. |
| KeyDeliverer | control | Identifies the owner of the token and looks the account up. |
| PersonalKey | entity | File, key and administrator flag of an account. |
| Session | entity | Receives the access. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The service stores nothing and logs no token; the accounts file is its only secret besides the client secret.
