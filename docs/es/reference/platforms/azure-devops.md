---
title: "Azure DevOps"
summary: "Lectura de una organización de Azure DevOps o de una colección de Azure DevOps Server: credenciales, permisos, cuentas e inicio de sesión."
order: 90
---

## Fuente

```yaml
sources:
  - type: azure-devops
    organization: my-organization
    projects: [my-project]
    token_env: AZURE_DEVOPS_TOKEN
```

| Campo | Obligatorio | Significado |
|---|---|---|
| `host` | No | Nombre del servidor, sin esquema ni ruta, por ejemplo git.example.com. Por defecto: `dev.azure.com`. |
| `organization` | Sí | Organización (o colección en Azure DevOps Server). |
| `projects` | No | Proyectos que se leen. Sin ninguno, todos los de la organización. |
| `token_env` | No | Nombre de la variable de entorno que contiene el token de solo lectura. Por defecto: `AZURE_DEVOPS_TOKEN`. |
| `repos` | No | Qué repositorios se leen: include, exclude (patrones con *), archived y forks. |

## Permisos mínimos

- `Code: Read`
- `Project and Team: Read`
- `Build: Read` (opcional)

## Credenciales

Cree un token de acceso personal con los alcances de la tabla anterior y guárdelo en `AZURE_DEVOPS_TOKEN`.

## Qué se lee

Los repositorios de los proyectos de `projects` (todos cuando la lista está vacía): commits, pull requests, revisiones y pipelines. Azure DevOps informa de los archivos modificados, no de las líneas. Con `visibility: public` solo se leen los proyectos públicos.

## Cuentas

El `login` es el nombre de inicio de sesión, por ejemplo `ana@example.com`. Solo se publica la parte anterior a `@`.

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: azure-devops, login: ana@example.com }
```

## Inicio de sesión

El inicio de sesión funciona con Azure DevOps Services mediante Microsoft Entra ID, con PKCE y sin secreto.

1. Registre una aplicación en Microsoft Entra ID como **aplicación de página única**, con la dirección del sitio, con barra final, como dirección de redirección.
2. Añada el permiso delegado `user_impersonation` de Azure DevOps.
3. Añada el proveedor. `tenant` es el identificador de su directorio; por defecto, `organizations`.

```yaml
auth:
  providers:
    - { type: azure-devops, client_id: su-id-de-aplicacion, tenant: su-id-de-inquilino }
```

Una instancia cifrada necesita además `AZURE_CLIENT_ID` (y, si lo desea, `AZURE_TENANTS`) en el [servicio de inicio de sesión](page:reference/sign-in-service).
