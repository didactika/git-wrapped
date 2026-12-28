---
id: UC-008
name: applyConfiguration
title: Apply the configuration changes
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-008 Apply the configuration changes — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/applyConfiguration/README.md) | [Analysis](../../../analysis/use-cases/applyConfiguration/README.md) | [Design](../../../design/use-cases/applyConfiguration/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/applyConfiguration/README.md#tests) |

Design: [README](../../../design/use-cases/applyConfiguration/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| ConfigOutput | view | `packages/web/src/views/admin/ConfigOutput.tsx:11` |
| openConfigPr | service | `packages/web/src/configpr.ts:18` |
| mergeConfig | service | `packages/web/src/configpr.ts:4` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| keeps comments and other keys when merging | Step 2 | `packages/web/test/admin.test.ts:29` |
| creates a branch, commits the merged file and opens the pull request without merging | Steps 2 and 3 | `packages/web/test/admin.test.ts:34` |
| maps the failures of GitHub | A2 | `packages/web/test/admin.test.ts:51` |
