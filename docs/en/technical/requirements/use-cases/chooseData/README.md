---
id: UC-006
name: chooseData
title: Choose the data
actor: Administrator
package: Administration
requirement: RF-006, RF-008, RF-019
entryPoints: "#/admin/data"
includes: applyConfiguration
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-006 Choose the data

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/chooseData/README.md) | [Design](../../../design/use-cases/chooseData/README.md) | [Implementation](../../../implementation/use-cases/chooseData/README.md) | [Tests](../../../implementation/use-cases/chooseData/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Administrator |
| Package | Administration |
| Goal | Set the period, the sources and the repository filters, get the YAML that applies it and see the state of the credentials. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-006, RF-008, RF-019 |
| Domain entities | Configuration, Source, Period |

## Context

The data an instance reads are configuration. The administration area lets an administrator edit them with validation and a preview instead of writing YAML by hand.

## Preconditions

- The session has the administration role.

## Postconditions

- Success: The page shows a valid configuration and the YAML of the changes; nothing is written until the YAML is applied.
- Failure: The fields in error are marked and the YAML cannot be applied until they are fixed.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Opens **Data selection** and fills the period and the filters, and adds or edits sources of any platform of the catalogue, each one with the fields of its platform. | Validates each field as it is typed and the whole result with the same schema the build uses, and shows "Valid configuration" or "Configuration error". |
| 2 | Applies the result. | Includes [applyConfiguration](../applyConfiguration/README.md). |
| 3 | Reads the **Credentials** card and opens the steps of a credential. | Shows the state that the last build found for each source and the steps for the deployment of the instance, each with a button to copy. No value is asked for or shown. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | A field is empty or invalid, or the configuration does not pass the schema. | Marks the field, shows the reason and disables copy, download and pull request. | Step 1 |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
