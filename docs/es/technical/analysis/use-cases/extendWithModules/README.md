---
id: UC-017
name: extendWithModules
title: Ampliar el sitio con un módulo
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-017 Ampliar el sitio con un módulo — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/extendWithModules/README.md) | **Análisis** | [Diseño](../../../design/use-cases/extendWithModules/README.md) | [Implementación](../../../implementation/use-cases/extendWithModules/README.md) | [Pruebas](../../../implementation/use-cases/extendWithModules/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/extendWithModules/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| LineaDeOrdenes | boundary | Recibe la configuración y los módulos. |
| CargadorDeModulos | control | Compila, comprueba y valida los módulos y ejecuta sus proveedores. |
| ModuleData | entity | Datos de cada persona y periodo. |
| RulePack | entity | Reglas del motor más las de los módulos. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

El proveedor solo recibe las entradas declaradas: sin red, sin entorno y sin tokens.
