---
id: UC-015
name: exportData
title: Export the data to a database
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-015 Export the data to a database — analysis realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/exportData/README.md) | **Analysis** | [Design](../../../design/use-cases/exportData/README.md) | [Implementation](../../../implementation/use-cases/exportData/README.md) | [Tests](../../../implementation/use-cases/exportData/README.md#tests) |

Requirements: [README](../../../requirements/use-cases/exportData/README.md)

## Participating classes

| Class | Stereotype | Responsibility |
| --- | --- | --- |
| ExportCommand | boundary | The `export` command and its output. |
| Exporter | control | Checks the request and coordinates collection, model and writing. |
| ModelBuilder | control | Turns people and their activity into entities with stable keys. |
| DatabaseWriter | boundary | Writes the model into one engine. |
| Configuration | entity | Names the instance and the variables of the connection. |
| DataExport | entity | The data of one instance inside the database. |

## Collaboration

![Collaboration](./collaboration.svg)

## Notes

The collection and the joining of identities are those of [Collect the data and build the site](../collectAndBuildSite/README.md).
