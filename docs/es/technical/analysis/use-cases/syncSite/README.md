---
id: UC-009
name: syncSite
title: Sincronizar el sitio
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-009 Sincronizar el sitio — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/syncSite/README.md) | **Análisis** | [Diseño](../../../design/use-cases/syncSite/README.md) | [Implementación](../../../implementation/use-cases/syncSite/README.md) | [Pruebas](../../../implementation/use-cases/syncSite/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/syncSite/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| SyncScreen | boundary | Muestra el repositorio y el flujo de trabajo y el resultado. |
| SyncStarter | control | Pide a GitHub que lance el flujo de trabajo. |
| Session | entity | El token y su permiso. |
| Configuration | entity | El repositorio y el flujo de trabajo del sitio. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

Iniciar el flujo de trabajo solo lo solicita; que el sitio cambie depende del flujo y de sus propias reglas de revisión.
