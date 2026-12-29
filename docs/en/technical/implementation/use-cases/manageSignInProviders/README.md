---
id: UC-007
name: manageSignInProviders
title: Manage sign-in providers
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-007 Manage sign-in providers — implementation

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../../requirements/use-case-overview.svg) | [Requirements](../../../requirements/use-cases/manageSignInProviders/README.md) | [Analysis](../../../analysis/use-cases/manageSignInProviders/README.md) | [Design](../../../design/use-cases/manageSignInProviders/README.md) | **Implementation** | [Tests](../../../implementation/use-cases/manageSignInProviders/README.md#tests) |

Design: [README](../../../design/use-cases/manageSignInProviders/README.md)

## Code

| Element | Kind | Location |
| --- | --- | --- |
| SignInPage | view | `packages/web/src/views/admin/SignInPage.tsx:19` |
| validateDrafts | service | `packages/web/src/auth/draft.ts:21` |
| authPatch | service | `packages/web/src/auth/draft.ts:46` |
| visibleProviders | service | `packages/web/src/auth/providers.ts:26` |
| AuthSchema | schema | `packages/core/src/config.ts:93` |

## Tests

| Test | Covers | Location |
| --- | --- | --- |
| validates fields and duplicates | A1 | `packages/web/test/admin.test.ts:9` |
| writes the auth section in snake case, with order and no secrets | Step 5 | `packages/web/test/admin.test.ts:17` |
| reads the configuration back into drafts and moves items | Steps 1 and 2 | `packages/web/test/admin.test.ts:22` |
| reads the older keys and the providers list, in order, hiding what is switched off or incomplete | RN-014 | `packages/web/test/auth.test.ts:122` |
| rechaza valores no válidos con mensajes que nombran el campo | A1 | `packages/core/test/config-auth.test.ts:169` |
