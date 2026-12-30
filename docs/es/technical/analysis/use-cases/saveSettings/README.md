---
id: UC-022
name: saveSettings
title: Guardar los ajustes
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-022 Guardar los ajustes: realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/saveSettings/README.md) | **Análisis** | [Diseño](../../../design/use-cases/saveSettings/README.md) | [Implementación](../../../implementation/use-cases/saveSettings/README.md) | [Pruebas](../../../implementation/use-cases/saveSettings/README.md#pruebas) |

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| AdminPages | boundary | Reúne los cambios e indica cómo va el guardado. |
| SettingsService | control | Verifica quién lo pide, aplica y comprueba el cambio. |
| SettingsStore | boundary | El repositorio, la carpeta o la base de datos que conserva los ajustes, con su historial. |
| Configuration | entity | Las claves editables y las reglas. |

## Colaboración

![Colaboración](./collaboration.svg)
