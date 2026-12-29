---
id: UC-004
name: updateMyData
title: Actualizar mis datos
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-004 Actualizar mis datos — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/updateMyData/README.md) | [Análisis](../../../analysis/use-cases/updateMyData/README.md) | [Diseño](../../../design/use-cases/updateMyData/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/updateMyData/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/updateMyData/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| UpdateCard | vista | `packages/web/src/views/home/UpdateCard.tsx:12` |
| buildLive | servicio | `packages/web/src/live.ts:6` |
| collectViewer | recolector | `packages/collect/src/github.ts:268` |
| GITHUB_PRIVATE_SCOPE | constante | `packages/web/src/auth/oauth.ts:14` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| tells GitHub App tokens (no scopes) from OAuth tokens | A1 | `packages/web/test/auth.test.ts:161` |
| atribuye commits, PR y revisiones por usuario y filtra repositorios privados | Paso 1 | `packages/collect/test/collect.test.ts:14` |
