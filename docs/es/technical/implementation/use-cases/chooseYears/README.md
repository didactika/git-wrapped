---
id: UC-019
name: chooseYears
title: Elegir los años publicados
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-019 Elegir los años publicados — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/chooseYears/README.md) | [Análisis](../../../analysis/use-cases/chooseYears/README.md) | [Diseño](../../../design/use-cases/chooseYears/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/chooseYears/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/chooseYears/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| YearsPage | vista | `packages/web/src/views/admin/YearsPage.tsx:16` |
| stateOf, setYear, setMode, hideAll | servicio | `packages/web/src/admin/years.ts:22` |
| yearAvailable | regla | `packages/core/src/years.ts:29` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| tells apart published, scheduled, closed and hidden | Paso 1 | `packages/web/test/admin-years.test.ts:18` |
| publishes and withdraws one year under each rule without contradictions | Paso 2 | `packages/web/test/admin-years.test.ts:23` |
| cannot publish a year the rule does not reach | A2 | `packages/web/test/admin-years.test.ts:37` |
