---
title: "Configuración del inicio de sesión"
summary: "Las claves auth y admins, los proveedores, las configuraciones para instancias públicas y cifradas, y los permisos que pide cada inicio de sesión."
order: 20
---

Las personas inician sesión con GitHub o GitLab. Iniciar sesión identifica a la persona, abre su propio Wrapped y, para los inicios de sesión enumerados en `admins`, desbloquea el área de administración. Un sitio compilado sin sección `auth` no tiene proveedores: su pantalla de acceso indica a la administración que añada uno, y los enlaces personales siguen funcionando.

## Qué hace el inicio de sesión

- Indica al sitio quién es la persona visitante, por su nombre de usuario en GitHub o en una instancia de GitLab. El sitio hace coincidir ese nombre de usuario con las cuentas de cada persona (véase [Personas y cuentas](page:reference/configuration#personas-y-cuentas)).
- En una instancia pública, abre el Wrapped propio de la persona y le permite añadir los datos que la compilación pública no contiene (véase [Actualizar sus datos](page:guides/update-your-data)).
- En una instancia cifrada, entrega la clave personal de la persona, de modo que no necesita un enlace personal.
- Otorga el rol de administración a los inicios de sesión enumerados en `admins`.

Solo se ofrecen los proveedores de `auth.providers` que son visibles, en el orden configurado, y solo esos se publican en `data/config.json`.

## Permisos

- **GitHub**: el inicio de sesión usa una GitHub App (véase [Credenciales](page:guides/developers/credentials)). Su token no tiene ámbitos: puede leer aquello en lo que está instalada la App y que la persona puede ver, con los permisos de solo lectura de la App. Con una aplicación OAuth, el inicio de sesión pide `read:user` y `repo` solo cuando la persona pide incluir repositorios privados o una persona administradora abre una solicitud de cambios o inicia la sincronización.
- **GitLab**: solo el ámbito `read_user`.

El token de acceso se conserva en el almacenamiento de sesión de la pestaña. No se envía a ningún servidor que no sea GitHub, GitLab y el servicio de inicio de sesión descrito más abajo, y desaparece al cerrar la pestaña o al cerrar sesión.

## Proveedores

```yaml
auth:
  providers:
    - { type: github, label: GitHub, client_id: Iv23xxxx, proxy: https://wrapped.example.org }
    - { type: gitlab, label: GitLab de la empresa, host: gitlab.example.com, client_id: abc, order: 2 }
    - { type: gitlab, host: gitlab.com, client_id: def, visible: false }
  key_proxy: https://wrapped.example.org
admins: [login-de-github, gitlab.example.com/otro-login]
```

| Campo | Significado |
|---|---|
| `auth.providers[].type` | `github` o `gitlab`. |
| `auth.providers[].label` | Texto del botón. Por defecto, `GitHub` o la dirección de la instancia de GitLab. |
| `auth.providers[].host` | Solo GitLab, incluidas las instancias autoalojadas. Por defecto, `gitlab.com`. GitHub no lo admite. |
| `auth.providers[].client_id` | Identificador público de la aplicación en ese proveedor. Obligatorio. |
| `auth.providers[].proxy` | Solo GitHub, obligatorio: dirección del [servicio de inicio de sesión](page:reference/sign-in-service) que intercambia el código por un token. GitLab no lo admite: usa PKCE y no guarda ningún secreto. |
| `auth.providers[].order` | Posición del botón, de menor a mayor. Por defecto, el orden de la lista. |
| `auth.providers[].visible` | `false` mantiene el proveedor configurado, pero ni lo ofrece ni lo publica. Por defecto, `true`. |
| `auth.key_proxy` | Dirección del servicio que entrega las claves personales. Solo para instancias cifradas. |
| `admins` | Inicios de sesión con el rol de administración: `login` para GitHub, `host/login` para GitLab. |

Los campos desconocidos, los proveedores repetidos y las direcciones no válidas detienen la compilación con un mensaje que nombra el campo, por ejemplo `auth.providers.0.proxy`. Las formas cortas antiguas `auth.github` (`client_id` y `proxy`) y `auth.gitlab` (una lista de `host` y `client_id`) siguen funcionando y equivalen a entradas de `providers`.

Nada de este bloque es secreto y todo se escribe en el archivo público `data/config.json`. La pestaña de administración **Inicio de sesión** produce este bloque por usted (véase [Configurar el inicio de sesión](page:guides/administrators/configure-sign-in)).

## Configuraciones

### Instancia pública

Para una instancia cuyos datos se publican sin cifrar. **GitHub** necesita una GitHub App y el servicio de inicio de sesión, que guarda el secreto de cliente e intercambia el código de autorización por un token; el secreto no puede ponerse en el navegador. **GitLab** no necesita servicio: el navegador usa el flujo de código de autorización con PKCE.

### Instancia cifrada con el servicio de claves

Para una instancia con `encrypt: true`. Los datos de cada persona se cifran con una clave personal. Tras iniciar sesión, el servicio de inicio de sesión comprueba con el proveedor quién es la persona y devuelve el archivo y la clave de esa persona, y de nadie más. Añada la dirección del servicio como `key_proxy`:

```yaml
encrypt: true
auth:
  providers:
    - { type: github, client_id: Iv23xxxx, proxy: https://wrapped.example.org }
  key_proxy: https://wrapped.example.org
admins: [login-de-github]
```

La compilación escribe además el archivo de cuentas que necesita el servicio. Véase [Instancia cifrada](page:guides/developers/encrypted-instance).

### Solo enlaces personales

Una instancia sin proveedores sigue abriendo los enlaces personales de una instancia cifrada.

## Administración

`admins` enumera los inicios de sesión que reciben el rol de administración tras iniciar sesión. En una instancia cifrada, el rol forma parte de cada entrada de `worker-accounts.json`. La lista es pública, porque los nombres de usuario de GitHub y GitLab son públicos.
