---
id: UC-008
name: applyConfiguration
title: Apply the configuration changes
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-008 Apply the configuration changes — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/applyConfiguration/README.md) | [Analysis](../../../analysis/use-cases/applyConfiguration/README.md) | **Design** | [Implementation](../../../implementation/use-cases/applyConfiguration/README.md) | [Tests](../../../implementation/use-cases/applyConfiguration/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/applyConfiguration/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| ConfigOutput | view | `packages/web/src/views/admin/ConfigOutput.tsx:11` |
| openConfigPr | service | `packages/web/src/configpr.ts:18` |
| mergeConfig | service | `packages/web/src/configpr.ts:4` |
| canWriteRepo | service | `packages/web/src/auth/session.ts:78` |

## Sequence

![Open a pull request with the changes](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| openConfigPr | token, repository `owner/name`, path, patch, title, body, branch | `{ ok, url }` or `{ ok: false, reason }` | unauthorized, forbidden, notfound, exists, invalid, network, other |
| mergeConfig | Existing YAML or null, patch | The YAML text with the keys replaced | `invalid-yaml` |

## Data touched

| Data | Operation |
| --- | --- |
| Configuration file of the repository (a branch and a commit) | Read, create a branch, write |
