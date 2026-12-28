---
id: UC-011
name: encryptAndPublishPrivateData
title: Cifrar y publicar datos privados
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-011 Cifrar y publicar datos privados — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/encryptAndPublishPrivateData/README.md) | **Análisis** | [Diseño](../../../design/use-cases/encryptAndPublishPrivateData/README.md) | [Implementación](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md) | [Pruebas](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/encryptAndPublishPrivateData/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| BuildCommand | boundary | La orden con `--keys-out`. |
| PublicationController | control | Deriva claves, cifra, escribe los archivos de claves y comprueba la salida. |
| PersonalKey | entity | El nombre de archivo y la clave de cada persona. |
| Wrapped | entity | Lo que se cifra. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

Quien tenga un enlace personal puede abrir el archivo de esa persona; revocar todos los enlaces significa compilar con un secreto maestro nuevo.
