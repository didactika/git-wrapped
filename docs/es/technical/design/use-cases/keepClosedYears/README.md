---
id: UC-020
name: keepClosedYears
title: Conservar los años cerrados
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-020 Conservar los años cerrados — realización de diseño

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/keepClosedYears/README.md) | [Análisis](../../../analysis/use-cases/keepClosedYears/README.md) | **Diseño** | [Implementación](../../../implementation/use-cases/keepClosedYears/README.md) | [Pruebas](../../../implementation/use-cases/keepClosedYears/README.md#pruebas) |

Análisis: [README](../../../analysis/use-cases/keepClosedYears/README.md)

## Elementos

| Elemento de diseño | Tipo | Código |
| --- | --- | --- |
| restoreArchive | paso de solo lectura de la Action | `packages/cli/src/archive-branch.ts:14` |
| openArchive, syncArchive | servicio | `packages/cli/src/archive.ts:109` |
| keepYears, bundlesFor | compilación | `packages/cli/src/pipeline.ts:384` |
| keep-archive | trabajo del workflow con acceso de escritura | `deploy/github/wrapped-with-archive.yml` |

## Secuencia

![Conservar los años cerrados](./sequence.svg)

## Contratos

| Operación | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| openArchive | carpeta, cifrado, clave maestra, clave anterior | entradas del archivo | ausente, alterado, otra clave, sin cifrar sobre cifrado |
| syncArchive | personas, rebuild, force, forget | años archivados de cada persona, estado de cada año, guardar | ninguno |
| restoreArchive | configuración, repositorio | carpeta y commit leído | rama que no puede leerse |

## Datos afectados

| Dato | Operación |
| --- | --- |
| Entradas del archivo y su índice | Crear, leer, reemplazar, borrar |
| Rama `wrapped-archive` | Reemplazar por un commit |
