/**
 * The validation messages of the core. Each one has a stable code, takes parameters and has a text in every language of
 * `MESSAGE_LANGS`; whoever shows it (the command line, the administration) chooses the language.
 *
 * Zod only carries a string as the message of an issue, so the code and its parameters travel inside it (`msg`) and are read back
 * with `issueOf`. Nothing else should look inside that string.
 */
import type { ZodError } from 'zod';
import type { MessageParams } from './messages.types';

export const MESSAGE_LANGS = ['es', 'en'] as const;
export type MessageLang = (typeof MESSAGE_LANGS)[number];

export const MESSAGES = {
  'config.invalid': { es: 'La configuración no es válida:', en: 'The configuration is not valid:' },
  'config.root': { es: '(raíz)', en: '(root)' },
  'config.unreadable': { es: 'el archivo no se puede leer como YAML', en: 'the file cannot be read as YAML' },
  'config.yaml': { es: 'el archivo no es YAML válido: {detail}', en: 'the file is not valid YAML: {detail}' },

  // Types and limits the schema checks.
  required: { es: 'es obligatorio', en: 'is required' },
  'type.string': { es: 'debe ser un texto', en: 'must be a text' },
  'type.number': { es: 'debe ser un número', en: 'must be a number' },
  'type.boolean': { es: 'debe ser «true» o «false»', en: 'must be “true” or “false”' },
  'type.array': { es: 'debe ser una lista', en: 'must be a list' },
  'type.object': { es: 'debe ser un bloque de claves y valores', en: 'must be a block of keys and values' },
  'type.other': { es: 'no tiene el tipo que se esperaba', en: 'does not have the expected type' },
  empty: { es: 'no puede estar vacío', en: 'cannot be empty' },
  tooShort: { es: 'es demasiado corto: como mínimo {min} caracteres', en: 'is too short: at least {min} characters' },
  tooLong: { es: 'es demasiado largo: como máximo {max} caracteres', en: 'is too long: at most {max} characters' },
  tooSmall: { es: 'debe ser como mínimo {min}', en: 'must be at least {min}' },
  tooBig: { es: 'debe ser como máximo {max}', en: 'must be at most {max}' },
  tooFew: { es: 'necesita como mínimo {min} elementos', en: 'needs at least {min} items' },
  tooMany: { es: 'admite como máximo {max} elementos', en: 'takes at most {max} items' },
  oneOf: { es: 'debe ser uno de: {values}', en: 'must be one of: {values}' },
  unknownKeys: { es: 'hay claves que no existen: {keys}', en: 'there are keys that do not exist: {keys}' },
  integer: { es: 'debe ser un número entero', en: 'must be a whole number' },
  invalid: { es: 'no es válido', en: 'is not valid' },

  // People and accounts.
  'id.invalid': {
    es: 'identificador no válido: solo letras, cifras, punto, guion y guion bajo (máximo 64), sin empezar por punto ni guion',
    en: 'invalid identifier: only letters, digits, dots, hyphens and underscores (64 at most), not starting with a dot or a hyphen',
  },
  'id.dots': { es: 'no puede contener «..»', en: 'cannot contain “..”' },
  'account.platform': { es: 'debe ser una de: {platforms}', en: 'must be one of: {platforms}' },
  'account.hostNeeded': {
    es: 'la plataforma «{platform}» necesita «host» (el servidor de la cuenta)',
    en: 'the platform “{platform}” needs “host” (the server of the account)',
  },
  'account.tenantGuid': {
    es: 'debe ser el identificador (GUID) del inquilino de Microsoft Entra ID',
    en: 'must be the identifier (GUID) of the Microsoft Entra ID tenant',
  },
  'account.subjectGuid': {
    es: 'debe ser el identificador de objeto (GUID) de la persona en Microsoft Entra ID',
    en: 'must be the object identifier (GUID) of the person in Microsoft Entra ID',
  },
  'account.onlyAzure': {
    es: 'solo se admite en cuentas de azure-devops',
    en: 'is only accepted in azure-devops accounts',
  },
  'account.tenantSubject': { es: '«tenant» y «subject» van juntos', en: '“tenant” and “subject” go together' },
  'account.idNumber': {
    es: 'debe ser el identificador numérico de la cuenta',
    en: 'must be the numeric identifier of the account',
  },
  'account.idPlatforms': {
    es: 'solo se admite en cuentas de github, gitlab, gitea, forgejo y codeberg',
    en: 'is only accepted in github, gitlab, gitea, forgejo and codeberg accounts',
  },

  // Identity of the accounts at build time.
  'identity.changed': {
    es: 'aviso: la cuenta {who} tiene ahora otro identificador que el fijado en «id»: puede ser de otra persona. No se le entrega ninguna clave ni se la reconoce; comprueba la cuenta y corrige «login» o «id».',
    en: 'warning: the account {who} now has an identifier other than the one set in “id”: it may belong to someone else. It gets no key and is not recognised; check the account and correct “login” or “id”.',
  },
  'identity.unresolved': {
    es: 'aviso: no se ha podido saber el identificador de la cuenta {who} ({detail}): no podrá obtener una clave al iniciar sesión. Comprueba el nombre y el token de esa plataforma, o fija «id» en la cuenta.',
    en: 'warning: the identifier of the account {who} could not be read ({detail}): it will not get a key when signing in. Check the name and the token of that platform, or set “id” on the account.',
  },
  'identity.notFound': {
    es: 'aviso: no se ha podido saber el identificador de la cuenta {who} porque el proveedor no la encuentra: no podrá obtener una clave al iniciar sesión. Comprueba el nombre y el token de esa plataforma, o fija «id» en la cuenta.',
    en: 'warning: the identifier of the account {who} could not be read because the provider does not find it: it will not get a key when signing in. Check the name and the token of that platform, or set “id” on the account.',
  },
  'identity.noId': { es: 'la respuesta no trae un identificador', en: 'the answer carries no identifier' },
  'identity.unpinned': {
    es: 'aviso: {count} cuentas sin «id» fijado: cada compilación toma el de quien tiene en ese momento el nombre de usuario. Fíjalo en «people» para que un nombre reutilizado no cambie de persona.',
    en: 'warning: accounts without a fixed “id”: {count}. Each build takes the one of whoever holds the username at that moment. Set it in “people” so that a reused name does not change who it is.',
  },
  'identity.failed': {
    es: 'No se ha podido preguntar el identificador de {count} cuentas sin «id» fijado, y publicar el archivo de cuentas sin ellas las dejaría sin clave. No se compila: vuelve a intentarlo, comprueba el token de la plataforma o fija «id» en esas cuentas.\n{list}',
    en: 'Accounts without a fixed “id” whose identifier could not be read: {count}. Publishing the accounts file without them would leave them without a key. Nothing is built: try again, check the token of the platform or set “id” on those accounts.\n{list}',
  },
  'identity.skipped': {
    es: 'aviso: no se ha podido saber el identificador de {count} cuentas. Sin «auth.key_proxy» ningún servicio usa el archivo de cuentas: se sigue sin ellas.\n{list}',
    en: 'warning: the identifier of some accounts could not be read ({count}). Without “auth.key_proxy” no service uses the accounts file: the build goes on without them.\n{list}',
  },

  // Site and period.
  'lang.code': { es: 'código de idioma no válido', en: 'invalid language code' },
  'period.start': {
    es: 'debe ser un día del año con la forma MM-DD, por ejemplo 09-01 (el 29 de febrero no vale)',
    en: 'must be a day of the year as MM-DD, for example 09-01 (29 February is not accepted)',
  },
  'period.rollover': {
    es: 'debe ser un día del año con la forma MM-DD, por ejemplo 02-01 (el 29 de febrero no vale)',
    en: 'must be a day of the year as MM-DD, for example 02-01 (29 February is not accepted)',
  },
  'years.mode': {
    es: 'solo se puede elegir los años con «period.mode: calendar-year»',
    en: 'the years can only be chosen with “period.mode: calendar-year”',
  },
  'years.both': {
    es: 'un año no puede estar a la vez en «open» y en «closed»',
    en: 'a year cannot be both in “open” and in “closed”',
  },
  'archive.mode': {
    es: 'el archivo de años necesita «period.mode: calendar-year» y «history: all»',
    en: 'the archive of years needs “period.mode: calendar-year” and “history: all”',
  },
  'visibility.publicData': {
    es: 'con «visibility: all» y sin «encrypt: true» el sitio publica en archivos legibles los nombres de los repositorios privados y sus mensajes de commit. Activa «encrypt: true» o, si es lo que quieres, añade «publish_private_data_unencrypted: true»',
    en: 'with “visibility: all” and without “encrypt: true” the site publishes the names of private repositories and their commit messages in readable files. Turn on “encrypt: true” or, if that is what you want, add “publish_private_data_unencrypted: true”',
  },

  // Personal links.
  'links.adminByLink': {
    es: '«admin_by_link» necesita los enlaces personales: quítalo o activa «personal_links»',
    en: '“admin_by_link” needs personal links: remove it or turn “personal_links” on',
  },
  'links.noSignIn': {
    es: 'sin enlaces personales, un sitio cifrado necesita un proveedor visible en «auth.providers» y «auth.key_proxy»: si no, nadie podría entrar',
    en: 'without personal links, an encrypted site needs a visible provider in “auth.providers” and “auth.key_proxy”: otherwise nobody could enter',
  },
  // Notices.
  'notify.siteUrl': {
    es: 'debe ser la dirección https del sitio, sin usuario, «?» ni «#»',
    en: 'must be the https address of the site, without a user, “?” or “#”',
  },
  'notify.ledger': {
    es: 'el webhook necesita además un canal de incidencias, donde queda escrito lo ya enviado',
    en: 'the webhook also needs an issue channel, where what was sent is written down',
  },
  'notify.duplicate': {
    es: 'cada tipo de canal solo puede estar una vez',
    en: 'each kind of channel can be there only once',
  },
  'notify.mode': {
    es: 'los avisos necesitan «period.mode: calendar-year»',
    en: 'the notices need “period.mode: calendar-year”',
  },

  // What the notices post.
  'notice.title': { es: 'Wrapped {year}: avísame', en: 'Wrapped {year}: notify me' },
  'notice.body': {
    es: 'Para que te avisen cuando se abra el Wrapped {year}, suscríbete a esta incidencia. Para dejar de recibir avisos, cancela la suscripción.',
    en: 'To be told when the Wrapped {year} opens, subscribe to this issue. To stop, unsubscribe.',
  },
  'notice.open': { es: 'Ya puedes ver tu Wrapped {year}: {url}', en: 'Your Wrapped {year} is open: {url}' },

  // Sign-in.
  'url.full': {
    es: 'debe ser una URL completa, por ejemplo https://wrapped-auth.example.org',
    en: 'must be a full URL, for example https://wrapped-auth.example.org',
  },
  'url.protocol': { es: 'debe empezar por http:// o https://', en: 'must start with http:// or https://' },
  'hostname.example': {
    es: 'debe ser un nombre de servidor, por ejemplo gitlab.example.com',
    en: 'must be a server name, for example gitlab.example.com',
  },
  'tenant.value': {
    es: 'debe ser «organizations», «common», un identificador de inquilino o un dominio',
    en: 'must be “organizations”, “common”, a tenant identifier or a domain',
  },
  'provider.type': { es: 'debe ser uno de: {types}', en: 'must be one of: {types}' },
  'provider.proxyRequired': {
    es: 'es obligatorio con {name}: dirección del servicio de autenticación',
    en: 'is required with {name}: the address of the sign-in service',
  },
  'provider.proxyUnused': { es: '{name} usa PKCE y no necesita «proxy»', en: '{name} uses PKCE and needs no “proxy”' },
  'provider.noHost': { es: '{name} no admite «host»', en: '{name} takes no “host”' },
  'provider.noHostGithub': {
    es: '{name} no admite «host»; solo github.com',
    en: '{name} takes no “host”; github.com only',
  },
  'provider.hostRequired': {
    es: 'es obligatorio con {name}: nombre del servidor, por ejemplo git.example.com',
    en: 'is required with {name}: the server name, for example git.example.com',
  },
  'provider.tenantOnlyAzure': {
    es: '«tenant» solo existe con azure-devops',
    en: '“tenant” only exists with azure-devops',
  },
  'provider.duplicate': { es: 'el proveedor {provider} está repetido', en: 'the provider {provider} is repeated' },

  // Data sources.
  'source.type': {
    es: 'tipo de fuente no válido; usa uno de: {types}',
    en: 'invalid source type; use one of: {types}',
  },
  'server.name': {
    es: 'debe ser un nombre de servidor sin esquema ni ruta, por ejemplo gitlab.example.com',
    en: 'must be a server name without scheme or path, for example gitlab.example.com',
  },
  'server.required': {
    es: 'es obligatorio: nombre del servidor, por ejemplo git.example.com',
    en: 'is required: the server name, for example git.example.com',
  },
  'name.account': {
    es: 'solo puede tener letras, cifras, punto, guion y guion bajo',
    en: 'can only have letters, digits, dots, hyphens and underscores',
  },
  'name.env': {
    es: 'debe ser el nombre de una variable de entorno',
    en: 'must be the name of an environment variable',
  },
  'name.orgPath': {
    es: 'solo puede tener letras, cifras, espacios, punto, guion y guion bajo, con «/» entre partes',
    en: 'can only have letters, digits, spaces, dots, hyphens and underscores, with “/” between parts',
  },
  'name.owner': {
    es: 'solo puede tener letras, cifras, espacios, punto, guion y guion bajo (y «~» al inicio)',
    en: 'can only have letters, digits, spaces, dots, hyphens and underscores (and “~” at the start)',
  },
  'name.contextPath': {
    es: 'debe ser una ruta como /bitbucket, sin barra final ni caracteres especiales',
    en: 'must be a path such as /bitbucket, without a trailing slash or special characters',
  },
  'name.branch': { es: 'no es un nombre de rama válido', en: 'is not a valid branch name' },
  'name.tokenUser': {
    es: 'solo letras, cifras, punto, guion y guion bajo',
    en: 'only letters, digits, dots, hyphens and underscores',
  },
  'list.owners': { es: 'indica al menos una organización o usuario', en: 'name at least one organisation or user' },
  'list.projects': { es: 'indica al menos un proyecto', en: 'name at least one project' },
  'list.users': { es: 'indica al menos un usuario, por ejemplo ~ana', en: 'name at least one user, for example ~ana' },
  'insecure.loopback': {
    es: 'http solo se admite con «localhost» o «127.0.0.1»; usa https en cualquier otro servidor',
    en: 'http is only accepted with “localhost” or “127.0.0.1”; use https on any other server',
  },
  'insecure.required': {
    es: 'http y git solo se admiten con insecure: true en localhost; usa https',
    en: 'http and git are only accepted with insecure: true on localhost; use https',
  },
  'insecure.address': {
    es: 'insecure solo vale con una dirección http o git en localhost',
    en: 'insecure only applies to an http or git address on localhost',
  },
  'ssh.knownHosts': {
    es: 'es obligatorio con ssh_key_env: la línea known_hosts del servidor',
    en: 'is required with ssh_key_env: the known_hosts line of the server',
  },
  'remote.spaces': {
    es: 'no puede contener espacios ni caracteres de control',
    en: 'cannot contain spaces or control characters',
  },
  'remote.dash': { es: 'no puede empezar por «-»', en: 'cannot start with “-”' },
  'remote.format': {
    es: 'debe ser una URL (https://…, ssh://…) o una dirección SSH como git@host:grupo/repo.git',
    en: 'must be a URL (https://…, ssh://…) or an SSH address such as git@host:group/repo.git',
  },
  'remote.credentials': {
    es: 'no debe llevar usuario ni contraseña; usa token_env',
    en: 'must not carry a user or a password; use token_env',
  },
  'remote.hostDash': { es: 'el servidor no puede empezar por «-»', en: 'the server cannot start with “-”' },
  'remote.protocol': {
    es: 'solo se admiten los protocolos https y ssh (http y git, únicamente en localhost con insecure: true)',
    en: 'only the https and ssh protocols are accepted (http and git only on localhost with insecure: true)',
  },
  'remote.loopback': {
    es: 'http y git solo se admiten en localhost o 127.0.0.1; usa https',
    en: 'http and git are only accepted on localhost or 127.0.0.1; use https',
  },

  // Export to a database.
  'analytics.instance': {
    es: 'es obligatorio: un nombre propio de esta instancia, por ejemplo «mi-equipo»',
    en: 'is required: a name of its own for this instance, for example “my-team”',
  },

  // Old keys that are ignored.
  'legacy.editionTeam': {
    es: 'La clave «edition» está obsoleta y se ignora: el motor tiene una sola edición. Las pantallas de equipo se aportan con un módulo; añádelo en «modules», por ejemplo «modules: [./ruta/del/módulo]».',
    en: 'The “edition” key is obsolete and ignored: the engine has a single edition. Team screens come from a module; add it to “modules”, for example “modules: [./path/to/module]”.',
  },
  'legacy.edition': {
    es: 'La clave «edition» está obsoleta y se ignora: el motor tiene una sola edición. Elimínala de la configuración.',
    en: 'The “edition” key is obsolete and ignored: the engine has a single edition. Remove it from the configuration.',
  },
  'legacy.impact': {
    es: 'La clave «impact» está obsoleta y se ignora: los datos adicionales por persona los lee un módulo. Activa el módulo que los produce en «modules» y mueve allí la ruta del archivo (en «options») si hace falta.',
    en: 'The “impact” key is obsolete and ignored: a module reads the additional data of each person. Enable the module that produces it in “modules” and move the file path there (in “options”) if needed.',
  },

  // Modules.
  'module.keyframes': {
    es: 'El módulo «{id}» no es válido: en «styles», el nombre de «@keyframes {name}» debe empezar por «{id}-» (por ejemplo «{id}-{name}»). Los nombres de las animaciones son comunes a todas las hojas de estilos del sitio.',
    en: 'The module “{id}” is not valid: in “styles”, the name of “@keyframes {name}” must start with “{id}-” (for example “{id}-{name}”). Animation names are shared by every style sheet of the site.',
  },

  // Rules, keys and reminders.
  'rules.image.id': {
    es: 'El identificador de la imagen «{id}» no es válido: hasta 40 letras minúsculas, números y guiones.',
    en: 'The id of the image “{id}” is not valid: up to 40 lower case letters, digits and hyphens.',
  },
  'rules.image.format': {
    es: 'La imagen «{id}» debe ser una URI «data:» en base64 de un PNG, JPEG o WebP.',
    en: 'The image “{id}” must be a base64 “data:” URI of a PNG, JPEG or WebP.',
  },
  'rules.image.type': {
    es: 'El contenido de la imagen «{id}» no es del tipo que declara: solo se admiten PNG, JPEG y WebP.',
    en: 'The content of the image “{id}” is not of the type it declares: only PNG, JPEG and WebP are accepted.',
  },
  'rules.image.size': { es: 'La imagen «{id}» pesa más de 40 KB.', en: 'The image “{id}” weighs more than 40 KB.' },
  'rules.image.dimensions': {
    es: 'La imagen «{id}» debe medir como mucho 256 × 256 píxeles.',
    en: 'The image “{id}” must be at most 256 × 256 pixels.',
  },
  'rules.image.count': {
    es: 'No puede haber más de 24 imágenes propias.',
    en: 'There cannot be more than 24 own images.',
  },
  'rules.image.total': {
    es: 'Entre todas, las imágenes propias pesan más de 512 KB.',
    en: 'All together, the own images weigh more than 512 KB.',
  },
  'metric.id': { es: 'Identificador de métrica no válido: «{id}».', en: 'Invalid metric identifier: “{id}”.' },
  'metric.exists': { es: 'La métrica «{id}» ya existe.', en: 'The metric “{id}” already exists.' },
  'metric.range': {
    es: 'La métrica «{id}» necesita un máximo mayor que el mínimo.',
    en: 'The metric “{id}” needs a maximum above its minimum.',
  },
  'key.theKey': { es: 'La clave', en: 'The key' },
  'credential.unreadable': {
    es: 'No se puede leer el archivo que señala {variable}_FILE: comprueba sus permisos.',
    en: 'The file named by {variable}_FILE cannot be read: check its permissions.',
  },
  'credential.noKey': {
    es: '{variable} está guardada cifrada y falta CREDENTIALS_PRIVATE_KEY (o CREDENTIALS_PRIVATE_KEY_FILE) para abrirla.',
    en: '{variable} is saved encrypted and CREDENTIALS_PRIVATE_KEY (or CREDENTIALS_PRIVATE_KEY_FILE) is missing to open it.',
  },
  'credential.badKey': {
    es: '{variable} no es una clave privada válida: créala con “git-wrapped credentials keys”.',
    en: '{variable} is not a valid private key: create one with “git-wrapped credentials keys”.',
  },
  'credential.wrongKey': {
    es: '{variable} está guardada cifrada con otra clave: comprueba CREDENTIALS_PRIVATE_KEY o guárdala de nuevo desde la administración.',
    en: '{variable} is saved encrypted with another key: check CREDENTIALS_PRIVATE_KEY or save it again from the administration.',
  },
  'credential.sealed': {
    es: 'No se puede abrir la credencial guardada {variable}: se ha alterado. Guárdala de nuevo desde la administración.',
    en: 'The saved credential {variable} cannot be opened: it has been altered. Save it again from the administration.',
  },
  'credential.version': {
    es: 'La credencial guardada {variable} es de una versión que esta compilación no conoce: actualiza git-wrapped.',
    en: 'The saved credential {variable} is of a version this build does not know: update git-wrapped.',
  },
  'credential.otherServer': {
    es: 'La credencial guardada {variable} es para otro servidor u otro tipo de fuente y no se usa: guárdala de nuevo desde la administración.',
    en: 'The saved credential {variable} is for another server or type of source and is not used: save it again from the administration.',
  },
  'credential.shared': {
    es: 'La credencial guardada {variable} no se usa: la comparten fuentes de servidores distintos. Da a cada una su propia variable.',
    en: 'The saved credential {variable} is not used: sources of different servers share it. Give each one its own variable.',
  },
  'key.master': { es: 'La clave maestra', en: 'The master key' },
  'key.encoding': { es: '{what} no es base64url válido.', en: '{what} is not valid base64url.' },
  'key.short': {
    es: '{what} debe tener al menos 256 bits (43 caracteres en base64url); tiene {bits}.',
    en: '{what} must be at least 256 bits (43 base64url characters); it has {bits}.',
  },
  'key.exact': {
    es: 'La clave de cifrado debe tener exactamente 256 bits (43 caracteres en base64url).',
    en: 'The encryption key must be exactly 256 bits (43 base64url characters).',
  },
  'key.noId': { es: 'El identificador no puede estar vacío.', en: 'The identifier cannot be empty.' },
  'file.noName': { es: 'El nombre del archivo no puede estar vacío.', en: 'The name of the file cannot be empty.' },
  'reminder.invalid': { es: 'Aviso no válido: {token}', en: 'Invalid reminder: {token}' },
} satisfies Record<string, Record<MessageLang, string>>;

export type MessageCode = keyof typeof MESSAGES;

/** The language of the messages for a language tag or a `LANG` value («es_ES.UTF-8»); English for any other. */
export const messageLang = (tag: string | undefined): MessageLang => (/^es($|[-_.@])/i.test(tag ?? '') ? 'es' : 'en');

/** The text of a code in a language. A parameter that starts with «@» is itself a code and is translated too. */
export interface ConfigIssue {
  path: string;
  code: MessageCode;
  params: MessageParams;
}

export function renderMessage(code: MessageCode, params: MessageParams = {}, lang: MessageLang = 'en'): string {
  return MESSAGES[code][lang].replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = String(params[name] ?? `{${name}}`);
    return v.startsWith('@') && Object.hasOwn(MESSAGES, v.slice(1))
      ? renderMessage(v.slice(1) as MessageCode, {}, lang)
      : v;
  });
}

const MARK = '\u0001';

/** A code and its parameters as the message of a Zod issue. */
export const msg = (code: MessageCode, params?: MessageParams): string => MARK + JSON.stringify([code, params ?? {}]);

/** What `msg` put in a message; null when the message is not one of ours. */
export function readMessage(message: string): { code: MessageCode; params: MessageParams } | null {
  if (!message.startsWith(MARK)) return null;
  const [code, params] = JSON.parse(message.slice(MARK.length)) as [MessageCode, MessageParams];
  return { code, params };
}

/** An error of the core. Its message is the English text; `text` gives it in another language. */
export class CodedError extends Error {
  constructor(
    readonly code: MessageCode,
    readonly params: MessageParams = {},
  ) {
    super(renderMessage(code, params));
  }
  text(lang: MessageLang): string {
    return renderMessage(this.code, this.params, lang);
  }
}

export class ConfigError extends Error {
  constructor(readonly issues: ConfigIssue[]) {
    super(formatIssues(issues, 'en'));
  }
  text(lang: MessageLang): string {
    return formatIssues(this.issues, lang);
  }
}

function formatIssues(issues: readonly ConfigIssue[], lang: MessageLang): string {
  const lines = issues.map(
    (i) => `  - ${i.path || renderMessage('config.root', {}, lang)}: ${renderMessage(i.code, i.params, lang)}`,
  );
  return [renderMessage('config.invalid', {}, lang), ...lines].join('\n');
}

type ZodIssue = ZodError['issues'][number];

/** The code of a Zod issue: the one of `msg` when the schema set it, and otherwise the one of the kind of check that failed. */
export function issueOf(i: ZodIssue): ConfigIssue {
  const path = i.path.map(String).join('.');
  const own = readMessage(i.message);
  if (own) return { path, ...own };
  const is = (code: MessageCode, params: MessageParams = {}): ConfigIssue => ({ path, code, params });
  switch (i.code) {
    case 'invalid_type': {
      // The input is only present when the check ran with `reportInput`; it is never put in a message.
      if ('input' in i && i.input === undefined) return is('required');
      const known = ['string', 'number', 'boolean', 'array', 'object'];
      return i.expected === 'int'
        ? is('integer')
        : is(
            known.includes(i.expected)
              ? (`type.${i.expected}` as MessageCode)
              : i.expected === 'record'
                ? 'type.object'
                : 'type.other',
          );
    }
    case 'too_small': {
      const min = Number(i.minimum);
      if (i.origin === 'string') return min <= 1 ? is('empty') : is('tooShort', { min });
      return i.origin === 'array' ? is('tooFew', { min }) : is('tooSmall', { min });
    }
    case 'too_big': {
      const max = Number(i.maximum);
      return i.origin === 'string'
        ? is('tooLong', { max })
        : i.origin === 'array'
          ? is('tooMany', { max })
          : is('tooBig', { max });
    }
    case 'invalid_value':
      return is('oneOf', { values: i.values.map(String).join(', ') });
    case 'unrecognized_keys':
      return is('unknownKeys', { keys: i.keys.join(', ') });
    default:
      return is('invalid');
  }
}
