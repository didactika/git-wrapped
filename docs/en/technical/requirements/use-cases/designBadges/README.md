---
id: UC-016
name: designBadges
title: Design badges and archetypes
actor: Administrator
package: Administration
requirement: RF-016, RF-008
entryPoints: "#/admin/studio"
includes: applyConfiguration
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-016 Design badges and archetypes

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/designBadges/README.md) | [Design](../../../design/use-cases/designBadges/README.md) | [Implementation](../../../implementation/use-cases/designBadges/README.md) | [Tests](../../../implementation/use-cases/designBadges/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Administrator |
| Package | Administration |
| Goal | Create or change a badge or an archetype, see who would earn it and keep it as a change of the rules file. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-016, RF-008 |
| Domain entities | RulePack, Badge, Archetype, Statistics |

## Context

The badges and archetypes of an instance are rules: the built-in ones, those of its modules and those of its rules file. The studio edits the rules file with validation and a preview on the people of the instance.

## Preconditions

- The session has the administration role.

## Postconditions

- Success: The rule is listed among the changes and can be applied.
- Failure: The fields in error are marked and the rule cannot be saved.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Opens **Badges and archetypes**. | Lists the built-in rules and those of the instance, with the number of people who would earn each one. |
| 2 | Creates a rule or opens one and fills the names, the icon or emblem, the rarity and the conditions or measures. | Validates each field and shows who would earn it and how many people lack the data. |
| 3 | Saves the rule in the changes. | Adds it to the changes of the rules file and names that file in the configuration when it is missing. |
| 4 | Applies the changes. | Includes [applyConfiguration](../applyConfiguration/README.md). |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 2 | A field is empty or invalid, or the identifier is taken. | Marks the field and keeps saving disabled. | Step 2 |
| A2 | 2 | The instance is encrypted or has no published data. | Shows no counts. | Step 3 |
| A3 | 1 | The administrator imports a rules file. | Lists each rule as new, replacing one, or with its problems; only valid rules are imported. | Step 4 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-004 | A condition whose data is missing is ignored, never treated as false. An archetype whose metrics are all missing is ignored. |
| RN-005 | A person gets the archetype with the highest weighted score; a modifier is added when its condition holds. A badge with rarity `auto` takes its rarity from the share of people who earn it. |
| RN-028 | A rule can be saved or imported only when every field is valid. A built-in rule is never edited: a change is a rule with the same identifier in the rules file. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
