---
id: UC-002
name: viewMyWrapped
title: Ver mi Wrapped
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-002 Ver mi Wrapped — implementación

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/viewMyWrapped/README.md) | [Análisis](../../../analysis/use-cases/viewMyWrapped/README.md) | [Diseño](../../../design/use-cases/viewMyWrapped/README.md) | **Implementación** | [Pruebas](../../../implementation/use-cases/viewMyWrapped/README.md#pruebas) |

Diseño: [README](../../../design/use-cases/viewMyWrapped/README.md)

## Código

| Elemento | Tipo | Ubicación |
| --- | --- | --- |
| PersonHome | vista | `packages/web/src/views/PersonHome.tsx:20` |
| Welcome | vista | `packages/web/src/views/home/Welcome.tsx:7` |
| YearSelect | selector | `packages/web/src/ui/YearSelect.tsx:5` |
| WrappedView | vista | `packages/web/src/views/WrappedView.tsx:15` |
| loadPerson | servicio | `packages/web/src/data.ts:26` |
| findRow | servicio | `packages/web/src/auth/roles.ts:42` |
| mountStory | reproductor | `packages/web/src/story/engine.ts:20` |
| SLIDE_DEFS | pantallas | `packages/web/src/story/slides.ts:122` |
| availableSlides | regla | `packages/core/src/bundle.ts:38` |

## Pruebas

| Prueba | Cubre | Ubicación |
| --- | --- | --- |
| halla la fila de la cuenta por sus cuentas, nunca por el nombre | Paso 1 | `packages/web/test/auth.test.ts:132` |
| Carga solo el año pedido | Paso 1 | `packages/web/test/years.test.ts:19` |
| Distingue un sitio sin primer año de uno que ya lo tiene | A6 | `packages/web/test/years.test.ts:64` |
| Cada tarjeta tiene detalle y ninguna fila queda sin destino | A8 | `packages/web/test/summary-views.test.ts:20` |
| omite lo que no tiene datos (sin módulos ni CI) | RN-003 | `packages/core/test/core.test.ts:56` |
| cada pantalla ofrece solo detalles que existen y cada fila lleva a una vista real | Paso 5 | `packages/web/test/detail.test.ts:81` |
| día: cifras reales del calendario y sin vista para un día vacío | Paso 5 | `packages/web/test/detail.test.ts:112` |
| asigna un arquetipo y evalúa insignias | RN-005 | `packages/core/test/core.test.ts:77` |
| toda pantalla interactiva explica cómo y tiene su pista traducida | Paso 5 | `packages/web/test/detail.test.ts:94` |
