# Security policy

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: **Security → Report a vulnerability** in this repository. Do not open a public issue.

You will receive an acknowledgement within five working days. Fixes are published on the `main` branch and recorded in the [changelog](CHANGELOG.md).

## Scope

- The engine (`packages/*`), the sign-in service (`auth/worker`), the GitHub Action (`action.yml`), the container images and the deployment files (`deploy/`).
- The generated site: it must never contain tokens, e-mail addresses or data of people who are not part of the configured instance.

## Design principles

- Tokens are read from environment variables and are never written to the generated data.
- The generated site is static, serves its own fonts and loads nothing from third-party servers at run time. A strict Content Security Policy is generated with every build (see [Security](docs/en/concepts/security.md)).
- In private instances every personal file is encrypted (AES-GCM, key derived with HKDF) and the key travels only in the URL fragment, which the server never receives.
- The build refuses unsafe person identifiers and file paths, and stops if a secret appears in the generated site.
- The production dependencies are audited on every pull request and every change of `main`, and updated weekly by Dependabot.

---

# Política de seguridad

## Comunicar una vulnerabilidad

Comunique las vulnerabilidades de forma privada desde **Security → Report a vulnerability** en este repositorio. No abra una incidencia pública.

Se acusa recibo en un máximo de cinco días laborables. Las correcciones se publican en la rama `main` y se anotan en el [registro de cambios](CHANGELOG.md).

## Alcance

- El motor (`packages/*`), el servicio de inicio de sesión (`auth/worker`), la GitHub Action (`action.yml`), las imágenes de contenedor y los archivos de despliegue (`deploy/`).
- El sitio generado: no debe contener nunca tokens, direcciones de correo ni datos de personas que no formen parte de la instancia configurada.

## Principios de diseño

- Los tokens se leen de variables de entorno y nunca se escriben en los datos generados.
- El sitio generado es estático, sirve sus propias fuentes tipográficas y no carga nada de servidores de terceros mientras se usa. Cada compilación genera una política de seguridad de contenido estricta (véase [Seguridad](docs/es/concepts/security.md)).
- En las instancias privadas, cada archivo personal se cifra (AES-GCM, clave derivada con HKDF) y la clave viaja solo en el fragmento de la dirección, que el servidor nunca recibe.
- La compilación rechaza identificadores de persona y rutas de archivo inseguros, y se detiene si aparece un secreto en el sitio generado.
- Las dependencias de producción se auditan en cada pull request y en cada cambio de `main`, y Dependabot las actualiza cada semana.
