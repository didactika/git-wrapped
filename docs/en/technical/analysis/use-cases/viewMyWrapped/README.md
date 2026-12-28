---
id: UC-002
name: viewMyWrapped
title: View my Wrapped
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-002 View my Wrapped — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/viewMyWrapped/README.md) | **Analysis** | [Design](../../../design/use-cases/viewMyWrapped/README.md) | [Implementation](../../../implementation/use-cases/viewMyWrapped/README.md) | [Tests](../../../implementation/use-cases/viewMyWrapped/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/viewMyWrapped/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| CoverScreen | boundary | Greets, selects the year and offers the story, the journey and the update. |
| StoryPlayer | boundary | Plays the screens, the details and the sound. |
| WrappedController | control | Loads the Wrapped of the account and feeds the player. |
| Wrapped | entity | The year in review of the person. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The screens a person gets are fixed when the Wrapped is built, not when it is played.
