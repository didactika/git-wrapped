---
id: UC-011
name: encryptAndPublishPrivateData
title: Encrypt and publish private data
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-011 Encrypt and publish private data — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/encryptAndPublishPrivateData/README.md) | **Analysis** | [Design](../../../design/use-cases/encryptAndPublishPrivateData/README.md) | [Implementation](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md) | [Tests](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/encryptAndPublishPrivateData/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| BuildCommand | boundary | The command with `--keys-out`. |
| PublicationController | control | Derives keys, encrypts, writes the keys files and checks the output. |
| PersonalKey | entity | The file name and the key of each person. |
| Wrapped | entity | What is encrypted. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

Whoever holds a personal link can open that person's file; revoking every link means building with a new master secret.
