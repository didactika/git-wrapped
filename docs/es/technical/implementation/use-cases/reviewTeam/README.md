---
id: UC-005
name: reviewTeam
title: Revisar al equipo
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-005 Revisar al equipo — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/reviewTeam/README.md) | [Análisis](../../../analysis/use-cases/reviewTeam/README.md) | [Diseño](../../../design/use-cases/reviewTeam/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/reviewTeam/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/reviewTeam/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| Overview | vista | `packages/web/src/views/admin/Overview.tsx:12` |
| AdminHome | vista | `packages/web/src/views/admin/AdminHome.tsx:10` |
| loadSummary | servicio | `packages/web/src/data.ts:18` |
| summarize | compilación | `packages/cli/src/pipeline.ts:103` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| ningún correo llega al sitio, ni con todas las personas colaboradoras de un repositorio local | RN-007 | `packages/cli/test/harden.test.ts:201` |
| una instancia cifrada escribe worker-accounts.json junto a las claves y no lo publica | A1 | `packages/cli/test/auth.test.ts:91` |
