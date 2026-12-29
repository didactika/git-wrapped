---
id: UC-017
name: extendWithModules
title: Extend the site with a module
actor: Administrator
package: Publication
requirement: RF-017
entryPoints: "modules"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-017 Extend the site with a module

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/extendWithModules/README.md) | [Design](../../../design/use-cases/extendWithModules/README.md) | [Implementation](../../../implementation/use-cases/extendWithModules/README.md) | [Tests](../../../implementation/use-cases/extendWithModules/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Administrator |
| Package | Publication |
| Goal | Add data, screens, rules and styles of your own to the Wrapped without changing git-wrapped. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-017 |
| Domain entities | Configuration, ModuleData, RulePack, Wrapped |

## Context

A module is a folder, a file or a package of the repository that holds the configuration. The build compiles it, runs its data provider in isolation and adds what it declares to the site.

## Preconditions

- The module lies inside the working directory of the build.

## Postconditions

- Success: The site holds the screens, rules and data of the module, in `modules.js`, `modules.css` and the files of the people.
- Failure: The build stops with the reason and nothing is published.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Writes the module and lists it in `modules` (or passes `--modules`). | Reads the configuration. |
| 2 | Builds the site. | Compiles the modules, checks that they use no forbidden interface and validates what they declare. |
| 3 | — | Runs the data provider once for each period with the declared input files, and adds screens, rules and data to each Wrapped. |
| 4 | Publishes the site. | The site shows the screens of the module to the people who have the data they need. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 2 | A module uses storage, network or dynamic code, or declares something invalid or repeated. | Stops the build and names the module and the reason. | End |
| A2 | 3 | A required input file is missing. | Stops the build; a missing optional file is a warning. | End |

## Business rules

| ID | Rule |
| --- | --- |
| RN-027 | Data that a module provides reach only the Wrapped of the period for which its provider returned them. |
| RN-029 | The data provider of a module runs isolated: without network, environment variables or files other than the inputs it declares. |
| RN-030 | A module cannot use the storage or the network of the browser or dynamic code, and cannot repeat the identifiers of the engine or of another module. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
