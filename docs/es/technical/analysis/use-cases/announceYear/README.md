---
id: UC-021
name: announceYear
title: Anunciar un año abierto
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-021 Anunciar un año abierto: realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/announceYear/README.md) | **Análisis** | [Diseño](../../../design/use-cases/announceYear/README.md) | [Implementación](../../../implementation/use-cases/announceYear/README.md) | [Pruebas](../../../implementation/use-cases/announceYear/README.md#pruebas) |

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| NotifyCommand | boundary | El comando `notify` y su registro. |
| Announcer | control | Crea las incidencias y publica cada aviso una vez. |
| IssueBoard | boundary | Las incidencias de una plataforma, vistas con una identidad verificada. |
| Configuration | entity | Contiene los canales, el interruptor y los años excluidos. |

## Colaboración

![Colaboración](./collaboration.svg)
