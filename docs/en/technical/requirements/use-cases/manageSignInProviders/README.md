---
id: UC-007
name: manageSignInProviders
title: Manage sign-in providers
actor: Administrator
package: Administration
requirement: RF-007, RF-008
entryPoints: "#/admin/signin"
includes: applyConfiguration
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-007 Manage sign-in providers

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/manageSignInProviders/README.md) | [Design](../../../design/use-cases/manageSignInProviders/README.md) | [Implementation](../../../implementation/use-cases/manageSignInProviders/README.md) | [Tests](../../../implementation/use-cases/manageSignInProviders/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Administrator |
| Package | Administration |
| Goal | Decide which sign-in buttons the login screen shows, rename and order them, add a provider of any platform of the catalogue that offers sign-in, check addresses and get the YAML of the `auth` section. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-007, RF-008 |
| Domain entities | SignInProvider, Configuration |

## Context

Who can sign in depends on providers that only the configuration of the instance defines. The administrator edits them here and sees the login screen they produce.

## Preconditions

- The session has the administration role.

## Postconditions

- Success: The page shows the preview of the login buttons and the YAML of `auth`; nothing is written until it is applied.
- Failure: Incomplete fields are marked and the YAML cannot be applied.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Opens **Sign-in**. | Reads the providers of the published configuration and shows the redirect address to register at each provider. |
| 2 | Switches a provider on or off, moves it, renames its button or removes it. | Updates the preview of the login buttons and the YAML. |
| 3 | Adds a provider, chooses its platform and fills the fields that platform needs: client identifier and, when it applies, server, sign-in service address or directory. | Validates each field (required, host, https address, length, duplicates). |
| 4 | Selects **Check connection**. | Asks the address without signing in and says whether it is reachable. |
| 5 | Applies the result. | Includes [applyConfiguration](../applyConfiguration/README.md). |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 3 | A field is empty, a host or an address is not valid, or a provider is repeated. | Shows the message of that field and disables the output. | Step 3 |
| A2 | 4 | The address does not answer. | Shows "Not reachable". | Step 2 |
| A3 | 1 | There is no provider. | Shows "No provider yet": nobody can sign in until one is added. | Step 3 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-014 | Only providers that are switched on and complete are offered and published. GitHub and Bitbucket Cloud providers need the address of the sign-in service; GitLab and Azure DevOps providers must not have one; Gitea, Forgejo and Codeberg providers may have it. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
