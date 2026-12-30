---
id: DOM
status: reviewed
origin: code
sourceOfTruth: code
---

# Modelo de dominio

## Propósito

git-wrapped convierte el historial de los repositorios en un resumen del año para cada persona que ha contribuido, se lo muestra a esa persona cuando inicia sesión y permite a la administración elegir los datos, las reglas y el acceso. Este modelo nombra los conceptos que hay detrás: quién es una persona, de qué se compone un Wrapped, cómo se calcula y se publica y cómo se decide el acceso.

## Jerarquía de entidades

La posición vertical de una entidad expresa su importancia para el objetivo del proyecto. No es herencia ni composición de UML.

| Nivel | Significado | Entidades | Por qué están aquí |
| --- | --- | --- | --- |
| 1 | Núcleo: el proyecto no puede existir sin ellas | Person, Wrapped | git-wrapped existe para dar a cada persona el resumen del año de su propio trabajo. |
| 2 | Estructurales: dependen directamente del núcleo | Account, Period, ActivityEvent, Archetype, Badge | Un Wrapped se compone de la actividad de las cuentas de una persona durante un periodo, y muestra un arquetipo e insignias. |
| 3 | Detalle: califican o especializan el nivel 2 | CommitEvent, PullEvent, ReviewEvent, IssueEvent, PipelineEvent, Statistics, RulePack, ModuleData, Source, PersonalKey, ArchivedYear | Describen cómo se calculan las cifras, cuáles son las reglas, de dónde se leen los datos y cómo se abren los archivos privados. |
| 4 | Soporte: catálogos, auditoría, configuración | Configuration, SignInProvider, Session, Reminder, DataExport | Configuran una instancia y su acceso sin cambiar lo que es un Wrapped. |

## Diagramas

### Vista general

![Vista general](./domain-model-simple.svg)

### Las personas y su Wrapped

![Las personas y su Wrapped](./domain-people.svg)

### Actividad, fuentes y reglas

![Actividad, fuentes y reglas](./domain-activity.svg)

### Configuración y acceso

![Configuración y acceso](./domain-configuration.svg)

## Diccionario de entidades

| Entidad | Nivel | Definición | Atributos clave | Atributos omitidos y por qué |
| --- | --- | --- | --- | --- |
| Person | 1 | Una persona colaboradora, conocida por una o más cuentas. El Wrapped trata de una persona. | `id`, `name`, `aliases` | `lang`: una preferencia que ninguna pantalla usa. |
| Wrapped | 1 | El resumen del año de una persona para un periodo: estadísticas, arquetipo, insignias y la lista de pantallas que existen. | `period`, `stats`, `profile`, `slides`, `generatedAt` | `years`, `sources`, `tz`: copias de datos de la compilación. |
| Account | 2 | La identidad de una persona en una plataforma del catálogo, o el autor de un repositorio git. | `platform`, `host`, `login`, `tenant`, `subject` | `tenant` y `subject` solo en Azure DevOps; nunca se publican. |
| Period | 2 | El intervalo que cubre un Wrapped: año natural, últimos 12 meses, semestre, trimestre, tres años o personalizado. | `start`, `end`, `label`, `months` | `prevStart`, `prevEnd`: solo sirven para comparar. |
| ActivityEvent | 2 | Un commit, pull request, revisión, incidencia o pipeline de una cuenta. | `repo`, `date`, `additions`, `deletions`, `state` | Los mensajes, los hashes y los detalles de cada evento no forman parte de ningún archivo publicado. |
| CommitEvent | 3 | Un commit. | `repo`, `sha`, `date`, `additions`, `deletions`, `files`, `message`, `langs`, `merge` |  |
| PullEvent | 3 | Una pull request o merge request. | `repo`, `number`, `createdAt`, `mergedAt`, `state`, `reviewers`, `firstReviewAt` |  |
| ReviewEvent | 3 | Una revisión de un cambio. | `repo`, `pr`, `date`, `state`, `author` |  |
| IssueEvent | 3 | Una incidencia. | `repo`, `number`, `createdAt`, `closedAt` |  |
| PipelineEvent | 3 | Una ejecución de integración continua. | `repo`, `date`, `status`, `durationSec`, `fixed` |  |
| Archetype | 2 | El perfil que mejor encaja con una persona, con un modificador opcional. | `id`, `score`, `modifier` |  |
| Badge | 2 | Un reconocimiento que se obtiene al cumplir una regla, con una rareza. | `id`, `rarity`, `secret` |  |
| Statistics | 3 | Las cifras calculadas para una persona y un periodo: volumen, ritmo, código, colaboración, entrega y curiosidades. | `volume.*`, `rhythm.*`, `code.*`, `collab.*` | Solo se enumeran las claves que lee una pantalla o una regla. |
| RulePack | 3 | Los arquetipos, modificadores e insignias vigentes: los incluidos más el archivo de reglas de la instancia. | `archetypes`, `modifiers`, `badges` |  |
| ModuleData | 3 | Datos por persona que no proceden de git, que un módulo del repositorio lee de sus propios archivos. | `id`, `inputs` |  |
| Source | 3 | De dónde se lee la actividad: organizaciones, grupos, proyectos o un repositorio de una plataforma del catálogo. | `type`, `host`, `token_env`, `repos` y los campos de cada plataforma | Los nombres de token son configuración, no parte del modelo. |
| PersonalKey | 3 | La clave que abre el archivo cifrado de una persona y el nombre de ese archivo. | `file`, `key`, `admin` |  |
| ArchivedYear | 3 | Lo calculado sobre una persona y un año cerrado, conservado para que sobreviva a sus fuentes. | `year`, `statsVersion`, `digest`, `incomplete` | El Wrapped calculado y las cifras de la administración: son las de Wrapped. |
| Configuration | 4 | El `config/wrapped.yml` de una instancia, validado al leerlo. | `title`, `modules`, `period`, `visibility`, `encrypt`, `admins` | Cada opción se enumera en la referencia de configuración. |
| SignInProvider | 4 | Una forma de iniciar sesión: GitHub, GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud o Azure DevOps, con su identificador de cliente público. | `type`, `host`, `tenant`, `client_id`, `proxy`, `order`, `visible` |  |
| Session | 4 | El inicio de sesión de una persona visitante en una pestaña del navegador, con sus roles. | `provider`, `login`, `expiresAt`, `access` | El token no forma parte de ningún dato publicado. |
| Reminder | 4 | Un aviso antes del día en que se genera el Wrapped. | `publish_on`, offsets |  |
| DataExport | 4 | La copia de los datos de una instancia en una base de datos del equipo: personas, cuentas, repositorios, actividad y cifras del periodo. | `instance`, `engine` | La conexión es un secreto del entorno, no parte del modelo. |

## Reglas de negocio

| ID | Regla | Entidades | Origen |
| --- | --- | --- | --- |
| RN-001 | Una persona se reconoce por su cuenta en cada plataforma, nunca por su correo: al iniciar sesión, en GitHub, GitLab y la familia de Gitea, por el nombre de usuario y el identificador numérico a la vez. Las cuentas de una persona en varias plataformas o instancias se unen mediante la lista `people`. | Person, Account | `packages/collect/src/merge.ts:30` |
| RN-002 | El identificador de una persona se usa como nombre de archivo: letras, cifras, punto, guion y guion bajo, como máximo 64 caracteres, sin empezar por punto ni guion. Un identificador repetido detiene la compilación. | Person | `packages/core/src/security.ts:6` |
| RN-003 | Una pantalla de la historia existe solo cuando hay datos para ella. | Wrapped | `packages/core/src/bundle.ts:38` |
| RN-004 | Una condición cuyos datos faltan se ignora, nunca se trata como falsa. Un arquetipo cuyas métricas faltan por completo se ignora. | Badge, Archetype, RulePack | `packages/core/src/rules.ts:93` |
| RN-005 | Una persona recibe el arquetipo con la puntuación ponderada más alta; se añade un modificador cuando se cumple su condición. Una insignia con rareza `auto` toma su rareza del porcentaje de personas que la obtienen. | Archetype, Badge | `packages/core/src/rules.ts:168` |
| RN-006 | Con un periodo de año natural y `history: all`, se crea un Wrapped para cada año con actividad. Una persona sin commits, pull requests ni revisiones no recibe archivo. | Wrapped, Period | `packages/cli/src/pipeline.ts:181` |
| RN-020 | Con `years`, un año se publica cuando está habilitado, o cuando es uno de los años siguientes y ha llegado su día de generación, y no está cerrado. Un año oculto no está en ningún archivo publicado; en una instancia cifrada, una persona administradora recibe una vista previa de los suyos. | Wrapped, Configuration | `packages/core/src/years.ts:33` |
| RN-037 | Un año cerrado de una persona se archiva una vez; desde entonces se publica el archivo, hasta que se pida reconstruirlo. Una reconstrucción que perdería datos requiere `--force`. Una entrada calculada cuando no se pudo leer todo se marca como incompleta y se sustituye cuando una compilación lee al menos lo mismo. | ArchivedYear | `packages/cli/src/archive.ts:212` |
| RN-038 | En una instancia cifrada, cada entrada del archivo tiene una clave derivada de la clave maestra, la persona y el año, y un nombre opaco. Un fichero que no se abre o no es válido detiene la compilación. | ArchivedYear, PersonalKey | `packages/cli/src/archive.ts:109` |
| RN-026 | Con un periodo de año natural y sin año en la configuración, el año que acaba de terminar sigue siendo el actual hasta el día de `period.rollover` (1 de febrero de forma predeterminada) del año siguiente, contado en la zona horaria de la configuración. | Period, Configuration | `packages/core/src/period.ts:31` |
| RN-027 | Los datos que aporta un módulo llegan únicamente al Wrapped del periodo para el que los devolvió su proveedor. | ModuleData, Period | `packages/cli/src/pipeline.ts:184` |
| RN-007 | Los mensajes de commit nunca se publican como texto y las direcciones de correo nunca se publican. | ActivityEvent, Wrapped | `packages/cli/src/pipeline.ts:308` |
| RN-008 | Con `visibility: public` solo se leen repositorios públicos. | Source | `packages/collect/src/github.ts:265` |
| RN-009 | Datos cifrados: la clave de cada persona se deriva con HKDF-SHA-256 de un secreto maestro de al menos 256 bits y del identificador de la persona; cada archivo usa AES-GCM con un vector aleatorio nuevo de 96 bits y queda ligado a su nombre; cualquier fallo muestra el mismo mensaje. | PersonalKey | `packages/core/src/crypto.ts:56` |
| RN-010 | El archivo de claves, el de cuentas y la caché deben estar fuera de la carpeta del sitio, y la compilación falla cuando el sitio terminado contiene el valor de un secreto. | PersonalKey, Configuration | `packages/cli/src/harden.ts:225` |
| RN-011 | Cada intento de inicio de sesión lleva un `state` aleatorio que se comprueba una sola vez cuando el proveedor regresa; todos los proveedores salvo GitHub y Bitbucket Cloud usan además un desafío PKCE. El código de un solo uso no permanece en la barra de direcciones. | Session | `packages/web/src/auth/oauth.ts:60` |
| RN-012 | Una sesión dura como máximo ocho horas (o la vida del token del proveedor si es menor), vive en el almacenamiento de sesión de la pestaña; tras confirmar la identidad solo se conserva un token de GitHub, la clave personal es una clave no extraíble en IndexedDB, y cerrar la sesión borra ambos y revoca el token cuando el proveedor lo permite. | Session | `packages/web/src/auth/session.ts:35` |
| RN-013 | Una cuenta es administradora cuando lo indica el servicio de claves o, en una instancia sin cifrado, cuando su cuenta está en `admins` (`login` para github.com, `servidor/usuario` para cualquier otro), comparada por el identificador publicado de la cuenta. Solo administra la cuenta escrita, no las demás cuentas de la misma persona. En una instancia cifrada con `admin_by_link`, un enlace personal también administra cuando el archivo que abre lo indica, algo que la compilación escribe para una persona con alguna cuenta en `admins`. Quien visita una demostración recibe exactamente el rol que eligió. | Session, Configuration | `packages/web/src/auth/roles.ts:34` |
| RN-014 | Solo se ofrecen y se publican los proveedores activados y completos. Los proveedores de GitHub y Bitbucket Cloud necesitan la dirección del servicio de inicio de sesión; los de GitLab y Azure DevOps no pueden tenerla; los de Gitea, Forgejo y Codeberg pueden tenerla. | SignInProvider | `packages/core/src/config.ts:97`, `packages/core/src/config.ts:148` |
| RN-015 | El servicio de claves entrega un archivo y una clave solo a la cuenta que el proveedor indica como propietaria del token, solo a orígenes permitidos y con un límite de ritmo por dirección; con GitHub solo acepta tokens emitidos a su propia App. | PersonalKey, Session | `auth/worker/src/index.ts:444` |
| RN-016 | Un recordatorio toca cuando los días que faltan para `publish_on` coinciden con uno de los desplazamientos de la lista (por defecto 30, 14, 7, 3, 2 y 1 días). | Reminder | `packages/core/src/reminders.ts:23`, `packages/core/src/reminders.ts:27` |
| RN-017 | Una actualización en directo se calcula en el navegador a partir del token de GitHub de la sesión y nunca se guarda ni se envía a otro sitio. | Wrapped, Session | `packages/web/src/live.ts:9` |
| RN-018 | Una sincronización programada escribe cada compilación en su propia carpeta y la publica con un cambio atómico; cuando una compilación falla se mantiene el sitio anterior. | Configuration | `deploy/sync.sh:51` |
| RN-019 | El service worker guarda solo los archivos estáticos enumerados cuando se compiló el sitio y la configuración pública. Los datos personales, los archivos cifrados, el índice y el resumen, las respuestas de acceso y de claves, otros orígenes y las peticiones con cabecera `Authorization` no se guardan nunca. | Configuration, Session | `packages/core/src/pwa.ts:60` |
| RN-042 | La invitación a instalar aparece solo en la portada de una persona con sesión, tras la primera interacción, nunca en la pantalla de acceso ni dentro de la historia, y no cuando la página ya se ejecuta como aplicación. | Session | `packages/web/src/pwa/install.ts:104` |
| RN-021 | Una versión nueva del sitio nunca sustituye por sí sola a la que está en marcha: espera a que la persona decida actualizar. | Configuration | `packages/web/src/pwa/sw.ts:114` |
| RN-022 | La exportación contiene las personas que el sitio publica; nunca se escriben direcciones de correo, y los mensajes de commit solo si se piden. | DataExport, Person | `packages/analytics/src/model.ts:32` |
| RN-023 | Una exportación solo cambia y borra datos que llevan su nombre de instancia, en estructuras creadas por la herramienta. | DataExport | `packages/analytics/src/writers/sql.ts:51` |
| RN-024 | La conexión con la base de datos usa TLS con el certificado comprobado, salvo hacia el propio equipo y los servidores permitidos expresamente. | DataExport, Configuration | `packages/analytics/src/connection.ts:55` |
| RN-025 | Una instancia cifrada solo se exporta cuando la configuración lo pide expresamente. | DataExport, Configuration | `packages/cli/src/export.ts:27` |
| RN-028 | Una regla solo puede guardarse o importarse cuando todos sus campos son válidos. Una regla incorporada no se edita: un cambio es una regla con el mismo identificador en el archivo de reglas. | Badge, Archetype, RulePack | `packages/web/src/admin/rules.ts:77` |
| RN-029 | El proveedor de datos de un módulo se ejecuta aislado: sin red, sin variables de entorno y sin más archivos que las entradas que declara. | ModuleData | `packages/cli/src/modules.ts:118` |
| RN-036 | Una credencial se lee de la variable que nombra la fuente o del archivo que señala esa variable con el sufijo `_FILE`, que tiene prioridad. Solo se publican su nombre, su estado y su fecha de caducidad, nunca su valor, y en una instancia cifrada van cifrados para las personas administradoras. | Source, Configuration | `packages/core/src/credentials.ts:30` |
| RN-039 | Con `personal_links: false` no hay enlaces personales: las claves y los nombres de archivo son distintos de los de un sitio con enlaces, y la opción exige en una instancia cifrada un proveedor de acceso con servicio de claves. | PersonalKey, Configuration | `packages/cli/src/pipeline.ts`, `packages/core/src/config.ts` |
| RN-040 | El aviso de que un año está abierto se envía solo con `notifications` configurado y `notify.enabled`, en una incidencia del año creada cuando seguía cerrado, una sola vez, como máximo siete días después del día en que se genera y únicamente si se comprueban la identidad del token y el registro de lo enviado. Lleva el año y la dirección del sitio. | Reminder, Configuration | `packages/cli/src/notify.ts`, `packages/core/src/notifications.ts` |
| RN-043 | Solo lee o guarda una persona administradora del servicio de inicio de sesión, reconocida por su identificador numérico y nombrada en los ajustes cuando estos indican quién administra; solo se aceptan las claves editables y un guardado indica la versión sobre la que se hizo. | Configuration | `auth/worker/src/admin.ts:78` |
| RN-044 | Un cambio de personas administradoras o de cuentas exige una confirmación y un inicio de sesión de los últimos diez minutos, y siempre deja una persona administradora que pueda iniciar sesión. | Configuration | `auth/worker/src/admin.ts:45` |
| RN-030 | Un módulo no puede usar el almacenamiento ni la red del navegador ni código dinámico, y no puede repetir identificadores del motor o de otro módulo. | ModuleData, RulePack | `packages/cli/src/modules.ts:93` |
| RN-031 | Un periodo sin actividad no se ofrece; cuando el actual no tiene ninguna, pasa a ser el actual el último anterior con actividad. | Period, Wrapped | `packages/core/src/bundle.ts:86` |
| RN-032 | Un commit sin usuario se asigna solo con datos inequívocos: un alias o un correo configurado, una dirección privada de la instancia, el correo de un miembro o un nombre que sea de una sola cuenta. Nunca por la parte local de un correo. | Account, Person, ActivityEvent | `packages/collect/src/gitlab.ts` |
| RN-033 | Ningún Wrapped se publica a medias sin aviso: una función desactivada o no permitida en un repositorio se omite y se resume, y cualquier otro fallo de lectura detiene la compilación. | Source, ActivityEvent, Wrapped | `packages/collect/src/common.ts` |
| RN-034 | Con `visibility: all` y sin cifrado, la configuración debe confirmar la publicación de datos privados con `publish_private_data_unencrypted`. | Configuration | `packages/core/src/config.ts` |
| RN-035 | Cada dato se cuenta por su propia fecha en la zona horaria configurada: un pull request abierto por su creación, uno fusionado por su fusión y una revisión por su fecha. Un commit repetido en una bifurcación cuenta una vez, en el original. | ActivityEvent, Period, Statistics | `packages/core/src/stats.ts` |

## Ciclos de vida

Un Wrapped va de los datos recogidos a la página de una persona. Una actualización en directo lo sustituye solo en el navegador.

![Wrapped](./entity-states/wrapped.svg)

Una sesión empieza en el inicio de sesión, puede pedir más permisos y termina cuando la persona cierra sesión o se agota el tiempo.

![Session](./entity-states/session.svg)
