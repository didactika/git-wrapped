---
id: UC-008
name: applyConfiguration
title: Aplicar los cambios de configuración
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-008 Aplicar los cambios de configuración — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/applyConfiguration/README.md) | [Análisis](../../../analysis/use-cases/applyConfiguration/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/applyConfiguration/README.md) | [Pruebas](../../../implementation/use-cases/applyConfiguration/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/applyConfiguration/README.md)

## Elementos

| Elemento de diseño | Tipo | Destino en el código |
| --- | --- | --- |
| Changes | vista | `packages/web/src/views/admin/Changes.tsx:50` |
| openConfigPr | servicio | `packages/web/src/configpr.ts:15` |
| mergeConfig | servicio | `packages/web/src/configpr.ts:5` |
| canWriteRepo | servicio | `packages/web/src/auth/session.ts:89` |

## Secuencia

![Abrir una solicitud de cambios con los cambios](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| openConfigPr | token, repositorio `propietario/nombre`, ruta, cambios, título, cuerpo, rama | `{ ok, url }` o `{ ok: false, reason }` | unauthorized, forbidden, notfound, exists, invalid, network, other |
| mergeConfig | YAML existente o null, cambios | El texto YAML con las claves sustituidas | `invalid-yaml` |

## Datos que toca

| Dato | Operación |
| --- | --- |
| Archivo de configuración del repositorio (una rama y un commit) | Leer, crear una rama, escribir |
