---
id: UC-006
name: chooseData
title: Choose the data and design badges
actor: Administrator
package: Administration
requirement: RF-006, RF-008
entryPoints: "#/admin/data, #/admin/studio"
includes: applyConfiguration
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Choose the data and design badges

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/chooseData/README.md) | [Design](../../../design/use-cases/chooseData/README.md) | [Implementation](../../../implementation/use-cases/chooseData/README.md) | [Tests](../../../implementation/use-cases/chooseData/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Administrator |
| Package | Administration |
| Goal | Set the period, the sources and the repository filters, or design a badge and see who would earn it, and get the YAML that applies it. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-006, RF-008 |
| Domain entities | Configuration, Source, Period, RulePack, Badge |

## Context

The data an instance reads and the badges it awards are configuration. The administration area lets an administrator edit them with validation and a preview instead of writing YAML by hand.

## Preconditions

- The session has the administration role.

## Postconditions

- Success: The page shows a valid configuration and the YAML of the changes; nothing is written until the YAML is applied.
- Failure: The fields in error are marked and the YAML cannot be applied until they are fixed.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Opens **Data selection** and fills the period and the filters, and adds or edits sources of any platform of the catalogue, each one with the fields of its platform. | Validates each field as it is typed and the whole result with the same schema the build uses, and shows "Valid configuration" or "Configuration error". |
| 2 | Opens **Badges and archetypes** and writes a name, a metric, a condition, a value and an icon. | Evaluates the rule on the people of the published data and shows the badge, how many people would earn it and its rarity. |
| 3 | Applies the result. | Includes [applyConfiguration](../applyConfiguration/README.md). |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | A field is empty or invalid, or the configuration does not pass the schema. | Marks the field, shows the reason and disables copy, download and pull request. | Step 1 |
| A2 | 2 | The instance is encrypted or has no published data. | The preview says there is no published data to try the badge on. | Step 3 |
| A3 | 2 | Nobody earns the badge. | Shows "nobody yet". | Step 3 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-004 | A condition whose data is missing is ignored, never treated as false. An archetype whose metrics are all missing is ignored. |
| RN-005 | A person gets the archetype with the highest weighted score; a modifier is added when its condition holds. A badge with rarity `auto` takes its rarity from the share of people who earn it. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
