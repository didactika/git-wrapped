---
id: UC-007
name: manageSignInProviders
title: Administrar los proveedores de acceso
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-007 Administrar los proveedores de acceso — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/manageSignInProviders/README.md) | **Análisis** | [Diseño](../../../design/use-cases/manageSignInProviders/README.md) | [Implementación](../../../implementation/use-cases/manageSignInProviders/README.md) | [Pruebas](../../../implementation/use-cases/manageSignInProviders/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/manageSignInProviders/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| SignInScreen | boundary | Los proveedores, sus campos, la vista previa y la salida. |
| ConfigurationController | control | Valida los borradores y construye la sección `auth`. |
| SignInProvider | entity | Un proveedor que se edita. |
| Configuration | entity | La configuración que recibe `auth`. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

La vista previa usa la misma regla que la pantalla de acceso: solo aparecen los proveedores activados y completos.
