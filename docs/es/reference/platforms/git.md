---
title: "Git (local)"
summary: "Lectura de un repositorio que ya está en el disco de la máquina de compilación."
order: 120
---

## Fuente

```yaml
sources:
  - type: git
    path: ./my-repository
```

| Campo | Obligatorio | Significado |
|---|---|---|
| `path` | Sí | Carpeta del repositorio. |
| `name` | No | Nombre con el que se muestra el repositorio. |

## Permisos mínimos

- Acceso de lectura a la carpeta

## Credenciales

No se necesita ninguna credencial: basta con poder leer la carpeta.

## Qué se lee

El historial del repositorio de `path`: commits con líneas y lenguajes exactos.

## Cuentas

Los autores se identifican por su correo, que nunca se publica: el sitio muestra la parte anterior a `@`.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: git, login: ana@example.com }
```

## Inicio de sesión

Git (local) no se ofrece como inicio de sesión. En una instancia cifrada, las personas entran con su enlace personal.
