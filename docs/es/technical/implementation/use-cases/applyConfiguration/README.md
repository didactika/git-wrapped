---
id: UC-008
name: applyConfiguration
title: Aplicar los cambios de configuración
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-008 Aplicar los cambios de configuración — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/applyConfiguration/README.md) | [Análisis](../../../analysis/use-cases/applyConfiguration/README.md) | [Diseño](../../../design/use-cases/applyConfiguration/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/applyConfiguration/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/applyConfiguration/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| ConfigOutput | vista | `packages/web/src/views/admin/ConfigOutput.tsx:11` |
| openConfigPr | servicio | `packages/web/src/configpr.ts:18` |
| mergeConfig | servicio | `packages/web/src/configpr.ts:4` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| keeps comments and other keys when merging | Paso 2 | `packages/web/test/admin.test.ts:29` |
| creates a branch, commits the merged file and opens the pull request without merging | Pasos 2 y 3 | `packages/web/test/admin.test.ts:34` |
| maps the failures of GitHub | A2 | `packages/web/test/admin.test.ts:51` |
