---
id: UC-002
name: viewMyWrapped
title: Ver mi Wrapped
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-002 Ver mi Wrapped — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/viewMyWrapped/README.md) | [Análisis](../../../analysis/use-cases/viewMyWrapped/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/viewMyWrapped/README.md) | [Pruebas](../../../implementation/use-cases/viewMyWrapped/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/viewMyWrapped/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| PersonHome | vista | `packages/web/src/views/PersonHome.tsx:20` |
| Welcome | vista | `packages/web/src/views/home/Welcome.tsx:7` |
| YearSelect | selector | `packages/web/src/ui/YearSelect.tsx:5` |
| WrappedBanner | vista | `packages/web/src/views/home/WrappedBanner.tsx:9` |
| SummaryCards | vista | `packages/web/src/views/home/SummaryCards.tsx:26` |
| WrappedView | vista | `packages/web/src/views/WrappedView.tsx:15` |
| loadPerson | servicio | `packages/web/src/data.ts:26` |
| mountStory | reproductor | `packages/web/src/story/engine.ts:20` |
| openDetail | reproductor | `packages/web/src/story/detail.ts:36` |
| soundtrack | servicio | `packages/web/src/audio/soundtrack.ts:115` |

## Secuencia

![Ver mi Wrapped](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| loadPerson | Configuración pública, sesión | PersonFile, o none, denied, error | Los tres motivos |
| mountStory | Contenedor, paquete, textos, pantalla inicial | Un manejador con `destroy` | — |

## Datos que toca

| Dato | Operación |
| --- | --- |
| `data/index.json`, `data/people/*` | Leer |
