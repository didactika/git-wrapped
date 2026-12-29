---
title: "Configuración del inicio de sesión"
summary: "Las claves auth y admins, los proveedores, las configuraciones para instancias públicas y cifradas, y los permisos que pide cada inicio de sesión."
order: 20
---

Las personas inician sesión con GitHub, GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud o Azure DevOps. Iniciar sesión identifica a la persona, abre su propio Wrapped y, para los inicios de sesión enumerados en `admins`, desbloquea el área de administración. Un sitio compilado sin sección `auth` no tiene proveedores: su pantalla de acceso indica a la administración que añada uno, y los enlaces personales siguen funcionando.

## Qué hace el inicio de sesión

- Indica al sitio quién es la persona visitante, por su cuenta en la plataforma y el servidor utilizados. El sitio hace coincidir esa cuenta, por su identificador numérico cuando la plataforma lo tiene, con las cuentas de cada persona (véase [Personas y cuentas](page:reference/configuration#personas-y-cuentas)).
- En una instancia pública, abre el Wrapped propio de la persona y le permite añadir los datos que la compilación pública no contiene (véase [Actualizar sus datos](page:guides/update-your-data)).
- En una instancia cifrada, entrega la clave personal de la persona, de modo que no necesita un enlace personal.
- Otorga el rol de administración a los inicios de sesión enumerados en `admins`.

Solo se ofrecen los proveedores de `auth.providers` que son visibles, en el orden configurado, y solo esos se publican en `data/config.json`.

## Permisos

- **GitHub**: el inicio de sesión usa una GitHub App (véase [Credenciales](page:guides/developers/credentials)). Su token no tiene ámbitos: puede leer aquello en lo que está instalada la App y que la persona puede ver, con los permisos de solo lectura de la App. Con una aplicación OAuth, el inicio de sesión pide `read:user` y `repo` solo cuando la persona pide incluir repositorios privados o una persona administradora abre una solicitud de cambios o inicia la sincronización.
- **GitLab**: solo el ámbito `read_user`.
- **Gitea, Forgejo y Codeberg**: solo el ámbito `read:user`.
- **Bitbucket Cloud**: el permiso **Account: Read** del consumidor OAuth.
- **Azure DevOps**: el permiso delegado `user_impersonation`, con el perfil básico de la cuenta.

La preparación de cada aplicación figura en la página de su [plataforma](page:reference/platforms).

El token de acceso de GitHub se conserva en el almacenamiento de sesión de la pestaña; el de cualquier otro proveedor se descarta en cuanto se confirma la identidad. Un token no se envía a ningún servidor que no sea el proveedor del inicio de sesión y el servicio de inicio de sesión descrito más abajo, y cerrar la sesión lo revoca cuando el proveedor lo permite.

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
| `auth.providers[].type` | `github`, `gitlab`, `gitea`, `forgejo`, `codeberg`, `bitbucket` o `azure-devops`. |
| `auth.providers[].label` | Texto del botón. Por defecto, el nombre de la plataforma o la dirección del servidor. |
| `auth.providers[].host` | Servidor de GitLab, Gitea, Forgejo o Codeberg, incluidos los autoalojados. Por defecto, `gitlab.com` o `codeberg.org`; obligatorio en Gitea y Forgejo. Los demás tipos no lo admiten. |
| `auth.providers[].client_id` | Identificador público de la aplicación en ese proveedor. Obligatorio. |
| `auth.providers[].proxy` | Dirección del [servicio de inicio de sesión](page:reference/sign-in-service) que intercambia el código por un token. Obligatorio en GitHub y Bitbucket Cloud; opcional en Gitea, Forgejo y Codeberg. GitLab y Azure DevOps no lo admiten: usan PKCE y no guardan ningún secreto. |
| `auth.providers[].tenant` | Solo Azure DevOps: inquilino de Microsoft Entra ID. Por defecto, `organizations`. |
| `auth.providers[].order` | Posición del botón, de menor a mayor. Por defecto, el orden de la lista. |
| `auth.providers[].visible` | `false` mantiene el proveedor configurado, pero ni lo ofrece ni lo publica. Por defecto, `true`. |
| `auth.key_proxy` | Dirección del servicio que entrega las claves personales. Solo para instancias cifradas. |
| `admins` | Inicios de sesión con el rol de administración: `login` para una cuenta de github.com, `servidor/usuario` para cualquier otra (`gitlab.com/ana`, `codeberg.org/ana`, `bitbucket.org/<account_id>`, `dev.azure.com/ana@example.com`). |

Los campos desconocidos, los proveedores repetidos y las direcciones no válidas detienen la compilación con un mensaje que nombra el campo, por ejemplo `auth.providers.0.proxy`. Las formas cortas antiguas `auth.github` (`client_id` y `proxy`) y `auth.gitlab` (una lista de `host` y `client_id`) siguen funcionando y equivalen a entradas de `providers`.

Nada de este bloque es secreto y todo se escribe en el archivo público `data/config.json`, salvo `admins` en una instancia cifrada. La pestaña de administración **Inicio de sesión** produce este bloque por usted (véase [Configurar el inicio de sesión](page:guides/administrators/configure-sign-in)).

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

Una instancia sin proveedores sigue abriendo los enlaces personales de una instancia cifrada: la pantalla de acceso ofrece el enlace personal como única acción. En una instancia sin proveedores, sin cifrado y sin roles de demostración no se puede entrar. El registro de la compilación avisa de ambos casos.

## Administración

`admins` enumera los inicios de sesión que reciben el rol de administración tras iniciar sesión. Un nombre sin servidor corresponde solo a una cuenta de github.com: el mismo nombre de usuario en GitLab, Gitea, Codeberg, un GitHub Enterprise Server o cualquier otra plataforma necesita su entrada `servidor/usuario`. El rol pertenece a la cuenta escrita en `admins`, no a la persona: cuando una persona tiene varias cuentas, solo administran las que figuran en la lista, y las demás abren el Wrapped de esa persona sin el rol. Para administrar con más de una cuenta, incluya cada una; el registro de la compilación nombra las cuentas de quien administra que no tienen el rol. En una instancia sin cifrado la lista es pública, porque los nombres de usuario de estas plataformas son públicos; de un nombre que es una dirección de correo solo se publica la parte anterior a `@`. El sitio publica además los identificadores de esas cuentas (`adminIds`) y reconoce a quien administra por el identificador y no por el nombre. Un nombre de inicio de sesión que es un correo, como en Azure DevOps, solo se reconoce así, por lo que la cuenta necesita `tenant` y `subject` en `people`. Una instancia cifrada publica una lista vacía: el rol procede únicamente del servicio de inicio de sesión, mediante `worker-accounts.json`, por lo que se necesita `key_proxy` para usar el área de administración (véase [Instancia cifrada](page:guides/developers/encrypted-instance)).
