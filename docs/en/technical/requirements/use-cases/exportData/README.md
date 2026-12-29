---
id: UC-015
name: exportData
title: Export the data to a database
actor: Administrator,Scheduler
package: Publication
requirement: RF-015
entryPoints: "git-wrapped export"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-015 Export the data to a database

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/exportData/README.md) | [Design](../../../design/use-cases/exportData/README.md) | [Implementation](../../../implementation/use-cases/exportData/README.md) | [Tests](../../../implementation/use-cases/exportData/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Administrator, Scheduler |
| Package | Publication |
| Goal | Copy the data of the instance into a database, so that the team can analyse it with its own tools. |
| Type | Secondary, essential |
| Level | User goal |
| Requirement | RF-015 |
| Domain entities | DataExport, Configuration, Person, Account, ActivityEvent, Statistics |

## Context

The site is static and needs no database. An instance that wants to query its data writes it into Neo4j, MongoDB, MySQL or PostgreSQL, run by the team itself.

## Preconditions

- A configuration with an `analytics` section that names the instance.
- A database, its user, and the variables with the address and the password.

## Postconditions

- Success: the database holds, for this instance name, exactly the data of the current collection; nothing else in the database has changed.
- Failure: the command ends with a message without credentials. In PostgreSQL and MySQL the previous data remains; in Neo4j and MongoDB the next run completes the state.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Runs `git-wrapped export --to <engine>`. | Reads the configuration and checks the engine, the instance and the address of the database. |
| 2 | — | Collects the data, or reads the cache with `--from-cache`, and joins accounts into people as the build does. |
| 3 | — | Builds the neutral model: entities with stable keys, without e-mail addresses. |
| 4 | — | Connects, brings the structure of the database up to date and writes the model, removing what no longer belongs to the instance. |
| 5 | Reads the result. | Prints the number of records of each entity. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | `--dry-run` is given. | Prints what would be written, without an address or a connection. | End |
| A2 | 1 | The instance has `encrypt: true` and the export is not expressly allowed. | Stops before collecting. | End |
| A3 | 1 | The address asks for a connection without TLS, or without verifying the certificate, to a server that is not allowed. | Stops before collecting. | End |
| A4 | 4 | The database has tables, collections or nodes with the names of the tool that it did not create, or a newer structure. | Stops without writing. | End |
| A5 | 4 | The connection or a write fails. | Reports the failure without credentials. | End |

## Business rules

| ID | Rule |
| --- | --- |
| RN-022 | The export holds the people that the site publishes (`people`, `people_mode`, `exclude`, `visibility`). E-mail addresses are never written, and commit messages only with `commit_messages: true`. |
| RN-023 | An export changes and deletes only data that carries its instance name, in structures that the tool created. |
| RN-024 | The connection uses TLS with a verified certificate, except towards the same computer and the servers listed in `allow_plaintext_to_hosts`. |
| RN-025 | An instance with `encrypt: true` is exported only with `export_readable_data_of_encrypted_instance: true`. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
