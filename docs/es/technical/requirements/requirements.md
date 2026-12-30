---
id: RQ
status: reviewed
origin: code
sourceOfTruth: code
---

# Catálogo de requisitos

## Funcionales

| ID | Requisito | Prioridad | Casos de uso |
| --- | --- | --- | --- |
| RF-001 | Una persona visitante inicia sesión con GitHub, GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud, Azure DevOps, un enlace personal o, en una demostración, un rol. | Alta | UC-001 |
| RF-002 | Una persona ve la portada de cada año y reproduce la historia del Wrapped, con detalles de cada pantalla y sonido. | Alta | UC-002 |
| RF-003 | Una persona ve sus años en una línea de tiempo, las tendencias entre ellos y dos años lado a lado. | Media | UC-003 |
| RF-004 | Una persona recalcula su Wrapped en el navegador con su cuenta de GitHub, con repositorios privados y organizaciones si lo desea. | Media | UC-004 |
| RF-005 | La administración ve a todas las personas que han contribuido, con filtros, totales, un gráfico y detalles. | Media | UC-005 |
| RF-006 | La administración elige el periodo, las fuentes y los filtros de repositorios. | Media | UC-006 |
| RF-007 | La administración decide qué proveedores de acceso ofrece la instancia, en qué orden y con qué texto. | Alta | UC-007 |
| RF-008 | Los cambios que produce el área de administración pueden aplicarse copiándolos, descargándolos o como una solicitud de cambios que no se fusiona. | Alta | UC-006, UC-007, UC-008, UC-016 |
| RF-009 | La administración inicia desde el sitio el flujo de publicación del repositorio. | Media | UC-009 |
| RF-010 | La compilación lee GitHub, GitLab, Bitbucket, Gitea, Forgejo, Codeberg, Gogs, Azure DevOps, SourceHut, Gerrit y cualquier repositorio git, une cuentas en personas, calcula cada Wrapped y escribe un sitio estático. | Alta | UC-010 |
| RF-011 | La compilación puede publicar los datos de cada persona cifrados con su propia clave y producir los archivos de claves. | Alta | UC-011 |
| RF-012 | Un flujo de trabajo programado puede preguntar cuántos días faltan para `publish_on` y qué recordatorio toca. | Baja | UC-013 |
| RF-013 | El servicio de inicio de sesión entrega el archivo y la clave personales de una instancia cifrada a la cuenta que es su propietaria. | Alta | UC-012 |
| RF-014 | Una persona instala el sitio como aplicación desde el navegador y la abre en su propia ventana; los archivos estáticos del sitio se guardan en el dispositivo para que se abra sin conexión, y no se guarda nunca ningún dato personal. | Media | UC-014 |
| RF-015 | Un administrador copia los datos de la instancia a Neo4j, MongoDB, MySQL o PostgreSQL, de forma repetible, sin que el sitio necesite una base de datos. | Baja | UC-015 |
| RF-016 | La administración diseña insignias y arquetipos, ve quién los obtendría e importa o exporta el archivo de reglas. | Media | UC-016 |
| RF-017 | Una instancia añade datos, pantallas, reglas y estilos propios con módulos de su repositorio. | Media | UC-017 |
| RF-018 | Con un periodo de año natural, el año que termina sigue siendo el actual hasta el día del cambio y los anteriores siguen disponibles. | Media | UC-018 |
| RF-019 | Una persona administradora ve, para cada fuente, qué credencial necesita, cómo entregarla en el despliegue de la instancia y el estado que encontró la última compilación. | Media | UC-006, UC-010 |
| RF-020 | Una instancia elige qué años se publican; un año oculto no está en ningún archivo publicado. | Alta | UC-010, UC-011, UC-019 |
| RF-021 | La compilación conserva lo calculado sobre cada año cerrado y lo publica cuando las fuentes ya no lo dan; un año se reconstruye o una persona se borra solo a petición; un año calculado cuando no se pudo leer todo se sustituye cuando una compilación posterior lee al menos lo mismo. | Alta | UC-020 |
| RF-022 | Quienes se suscriben a la incidencia de un año cerrado reciben un único aviso cuando ese año se abre. | Baja | UC-021 |
| RF-023 | Con un almacén de ajustes, una persona administradora guarda lo que edita, ve el historial y restaura una entrada anterior. | Media | UC-022 |

## No funcionales

| ID | Atributo de calidad | Requisito | Medida | Prioridad |
| --- | --- | --- | --- | --- |
| RNF-001 | Seguridad | Ningún secreto llega al sitio publicado, y el sitio se ejecuta bajo una política de seguridad de contenido estricta. | La compilación falla cuando la salida contiene el valor de un secreto; la política no permite scripts en línea ni recursos remotos. | Alta |
| RNF-002 | Privacidad | El Wrapped de nadie se muestra sin iniciar sesión, el sitio nunca lista personas a quienes lo visitan, y los archivos cifrados llevan nombres que no revelan a su propietario. | Las direcciones de correo y los mensajes de commit no se publican nunca como texto. | Alta |
| RNF-003 | Sencillez de alojamiento | El sitio no necesita base de datos ni servidor propio. | Funciona en GitHub Pages o en cualquier alojamiento estático; solo el servicio de inicio de sesión es un servicio. | Alta |
| RNF-004 | Accesibilidad | Todos los controles funcionan con el teclado, la historia respeta el movimiento reducido y la página ofrece un enlace para saltar al contenido. | Las pestañas, los gráficos y los controles de detalle son botones con nombre; `prefers-reduced-motion` detiene el avance automático. | Media |
| RNF-005 | Idiomas | El inglés y el español están completos, y un idioma nunca se publica a medias. | Las pruebas fallan cuando un idioma tiene claves que el inglés no tiene o carece de claves que sí tiene. | Media |
| RNF-006 | Despliegue | El sitio, el servicio de inicio de sesión y la sincronización se ejecutan como contenedores sin privilegios, con sistema de archivos de solo lectura y sin secretos en la imagen. | Los archivos de Compose, Kubernetes y Helm se validan en cada solicitud de cambios. | Media |
| RNF-007 | Disponibilidad de la publicación | Una compilación fallida nunca deja a las personas con un sitio a medio construir. | Cada compilación va a su propia carpeta y se publica con un cambio atómico; el sitio anterior se mantiene cuando una compilación falla. | Media |
| RNF-008 | Protección frente al abuso | El servicio de inicio de sesión limita las peticiones por dirección y responde solo a orígenes permitidos. | 30 peticiones POST por minuto y dirección por defecto, respondidas con 429 y `Retry-After`. | Media |

## Reglas de negocio

Las reglas están en el diccionario del [modelo de dominio](../domain/README.md#reglas-de-negocio). Las reglas que cambian el comportamiento se repiten en los casos de uso que las aplican.
