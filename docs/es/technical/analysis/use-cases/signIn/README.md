---
id: UC-001
name: signIn
title: Iniciar sesión
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-001 Iniciar sesión — realización de análisis

| Resumen | Requisitos | Análisis | Diseño | Implementación | Pruebas |
| --- | --- | --- | --- | --- | --- |
| [Casos de uso](../../../requirements/use-case-overview.svg) | [Requisitos](../../../requirements/use-cases/signIn/README.md) | **Análisis** | [Diseño](../../../design/use-cases/signIn/README.md) | [Implementación](../../../implementation/use-cases/signIn/README.md) | [Pruebas](../../../implementation/use-cases/signIn/README.md#pruebas) |

Requisitos: [README](../../../requirements/use-cases/signIn/README.md)

## Clases participantes

| Clase | Estereotipo | Responsabilidad |
| --- | --- | --- |
| SignInScreen | boundary | Ofrece los proveedores, los roles de demostración y el enlace personal, y explica los fallos. |
| SignInController | control | Prepara y completa el inicio de sesión, comprueba el state y decide los roles. |
| Session | entity | El inicio de sesión de la pestaña: proveedor, login, caducidad y acceso. |
| SignInProvider | entity | Una forma de iniciar sesión configurada. |

## Colaboración

![Colaboración](./collaboration.svg)

## Notas

Cómo se intercambia el token con cada proveedor y dónde se guardan el state y la sesión se decide en el diseño.
