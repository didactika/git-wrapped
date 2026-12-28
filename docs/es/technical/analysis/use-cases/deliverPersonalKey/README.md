---
id: UC-012
name: deliverPersonalKey
title: Entregar mi clave personal
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-012 Entregar mi clave personal — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/deliverPersonalKey/README.md) | **Análisis** | [Diseño](../../../design/use-cases/deliverPersonalKey/README.md) | [Implementación](../../../implementation/use-cases/deliverPersonalKey/README.md) | [Pruebas](../../../implementation/use-cases/deliverPersonalKey/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/deliverPersonalKey/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| SignInService | boundary | El punto de acceso `/key`. |
| KeyDeliverer | control | Identifica al propietario del token y busca la cuenta. |
| PersonalKey | entity | Archivo, clave y marca de administración de una cuenta. |
| Session | entity | Recibe el acceso. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

El servicio no almacena nada ni registra ningún token; el archivo de cuentas es su único secreto además del secreto de cliente.
