---
id: UC-019
name: chooseYears
title: Elegir los años publicados
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-019 Elegir los años publicados — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/chooseYears/README.md) | [Análisis](../../../analysis/use-cases/chooseYears/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/chooseYears/README.md) | [Pruebas](../../../implementation/use-cases/chooseYears/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/chooseYears/README.md)

## Elementos

| Elemento de diseño | Tipo | Código |
| --- | --- | --- |
| YearsPage | vista | `packages/web/src/views/admin/YearsPage.tsx:16` |
| reglas de años | servicio | `packages/web/src/admin/years.ts:22` |
| yearAvailable | regla compartida con la compilación | `packages/core/src/years.ts:29` |

## Secuencia

![Elegir los años publicados](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| stateOf | regla, año, contexto | publicado, programado, cerrado u oculto | ninguno |
| setYear | regla, año, activado | nueva regla | ninguno |
| yearsValue | nueva regla, valor del fichero | valor que se escribe | ninguno |

## Datos afectados

| Dato | Operación |
| --- | --- |
| `years` en la configuración | Actualizar (cambio pendiente) |
