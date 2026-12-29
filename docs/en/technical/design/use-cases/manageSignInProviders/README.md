---
id: UC-007
name: manageSignInProviders
title: Manage sign-in providers
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-007 Manage sign-in providers — design realization

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/manageSignInProviders/README.md) | [Analysis](../../../analysis/use-cases/manageSignInProviders/README.md) | **Design** | [Implementation](../../../implementation/use-cases/manageSignInProviders/README.md) | [Tests](../../../implementation/use-cases/manageSignInProviders/README.md#tests) |

Analysis: [README](../../../analysis/use-cases/manageSignInProviders/README.md)

## Elements

| Design element | Kind | Code target |
| --- | --- | --- |
| SignInPage | view | `packages/web/src/views/admin/SignInPage.tsx:38` |
| draftsFrom, validateDrafts, authPatch, move | service | `packages/web/src/auth/draft.ts:21` |
| visibleProviders | service | `packages/web/src/auth/providers.ts:27` |
| AuthSchema | schema | `packages/core/src/config.ts:105` |
| PLATFORMS | catalogue | `packages/core/src/platforms.ts:245` |

## Sequence

![Manage sign-in providers](./sequence.svg)

## Contracts

| Operation | Input | Output | Errors |
| --- | --- | --- | --- |
| validateDrafts | List of provider entries | Errors by field: required, host, url, long, duplicate | — |
| authPatch | Provider entries, key service address | `auth` section in snake case, with order and no secrets | — |

## Data touched

| Data | Operation |
| --- | --- |
| `data/config.json` (`auth`) | Read |
