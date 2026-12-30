---
id: UC-022
name: saveSettings
title: Save the settings
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-022 Save the settings: analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/saveSettings/README.md) | **Analysis** | [Design](../../../design/use-cases/saveSettings/README.md) | [Implementation](../../../implementation/use-cases/saveSettings/README.md) | [Tests](../../../implementation/use-cases/saveSettings/README.md#tests) |

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| AdminPages | boundary | Collects the changes and says how the saving goes. |
| SettingsService | control | Verifies who asks, applies and checks the change. |
| SettingsStore | boundary | The repository, folder or database that keeps the settings, with their history. |
| Configuration | entity | The editable keys and the rules. |

## Collaboration

![Collaboration](./collaboration.svg)
