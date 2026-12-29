---
id: UC-016
name: designBadges
title: Design badges and archetypes
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-016 Design badges and archetypes — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/designBadges/README.md) | **Analysis** | [Design](../../../design/use-cases/designBadges/README.md) | [Implementation](../../../implementation/use-cases/designBadges/README.md) | [Tests](../../../implementation/use-cases/designBadges/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/designBadges/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| StudioScreen | boundary | Gallery, editor, preview and import dialog. |
| StudioController | control | Validates the rule, evaluates it and records the change. |
| RulePack | entity | The rules in force. |
| Statistics | entity | The figures of the people used by the preview. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The built-in rules are never edited: a change is a rule with the same identifier in the rules file.
