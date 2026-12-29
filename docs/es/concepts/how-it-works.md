---
title: "Cómo funciona"
summary: "Cómo una compilación convierte repositorios en un sitio estático, cómo decide el sitio qué ve cada visitante y qué archivos publica."
order: 10
---

git-wrapped tiene una compilación y un sitio. La compilación se ejecuta donde están sus credenciales, lee las fuentes y escribe archivos. El sitio es una aplicación estática que lee esos archivos en el navegador de quien lo visita. Mientras se usa el sitio no se ejecuta nada en un servidor, salvo el servicio de inicio de sesión, que es opcional.

## La compilación

```text
Fuentes -> Recoger -> Unir cuentas por persona -> Estadísticas, arquetipo e insignias
        -> ¿encrypt? -> no: archivos JSON en claro
                     -> sí: archivos cifrados
        -> Sitio estático
```

1. **Recoger.** La compilación lee las [plataformas](page:reference/platforms) de la configuración (organizaciones, grupos, proyectos o repositorios) con una credencial de solo lectura. Se reúnen commits, pull requests, revisiones, incidencias y pipelines de cada cuenta.
2. **Unir.** Las cuentas se unen en personas con la lista `people` de la configuración. Una persona se reconoce por su nombre de usuario en cada plataforma, no por su correo.
3. **Calcular.** Para cada persona y cada periodo, la compilación calcula las estadísticas, elige el arquetipo y evalúa las insignias. Con `history: all` y un periodo de año natural, crea un Wrapped para cada uno de los últimos doce años con actividad.
4. **Escribir.** Escribe el sitio: la aplicación web, `data/config.json` y un archivo por persona. Con `encrypt: true` cada archivo se cifra con su propia clave.
5. **Comprobar.** Antes de terminar busca secretos en la salida y falla si encuentra alguno, aplica la política de seguridad de contenido y escribe el archivo de cabeceras.

Una sincronización que usted ejecute repite estos pasos de forma programada y publica el resultado. Véase [Despliegue autoalojado](page:guides/developers/self-hosted-deployment).

## El sitio

Al cargarse, el sitio lee `data/config.json`: el título, los idiomas, el periodo, si es una demostración, si está cifrado, los proveedores de acceso y, en una instancia sin cifrado, la lista de administradores. Nunca contiene un secreto.

| Visitante | Qué hace el sitio |
|---|---|
| Sin iniciar sesión | Muestra la pantalla de inicio de sesión y nada más. Una dirección que necesita sesión lleva a ella y le devuelve después. |
| Con sesión de GitHub o GitLab | Busca el archivo de la persona propietaria de esa cuenta y muestra la portada. Si la cuenta es de administración, muestra también el área de administración. |
| Con sesión en una instancia cifrada | Pide al servicio de inicio de sesión el archivo y la clave personales, descarga el archivo cifrado y lo descifra en el navegador. |
| Con un enlace personal | Descarga el archivo cifrado indicado en el enlace y lo descifra con la clave del enlace. |
| Rol de demostración | Abre la persona ficticia o la administración de una organización sintética. |

## Tres capas de datos

| Capa | Qué contiene | Dónde se calcula | Dónde termina |
|---|---|---|---|
| Pública | Contribuciones a repositorios públicos, de todas las personas colaboradoras | Durante la compilación | En el sitio publicado. No en git. |
| Personal | Todo lo que una persona puede leer, también lo privado | En su navegador, tras **Actualizar mis datos** | En ningún sitio. Solo memoria. |
| Interna | Varias fuentes unidas por persona, opcionalmente cifradas | Durante la compilación, en su propio entorno | Archivos cifrados, una clave por persona |

Véase [Privacidad y acceso](page:concepts/privacy-and-access) para el significado práctico de cada capa y [Archivos publicados](page:reference/published-files) para los archivos.

## Periodos y años

Un Wrapped cubre un periodo: un año natural, los últimos 12 meses, un semestre, un trimestre, tres años o un intervalo personalizado que empieza en el día y el mes que usted elija. El Wrapped del periodo configurado es el actual de la persona. Con un periodo de año natural y `history: all` se publican también los años anteriores, y el sitio los ofrece como selector de año, línea de tiempo y trayectoria.

### Cambio de año

Con un periodo de año natural y sin año en la configuración, el año que acaba de terminar sigue siendo el Wrapped actual durante enero, y el año nuevo pasa a ser el actual el 1 de febrero. El día se cuenta en la zona horaria de la configuración y se cambia con `period.rollover`; con `01-01` el año nuevo es el actual desde su primer día.

Mientras el año anterior es el actual, el año en curso aparece en el selector de años solo cuando tiene actividad. Un año sin actividad no se ofrece. La trayectoria no enfrenta el año en curso a un año completo salvo que usted elija compararlos.

Los datos que añade un [módulo](page:guides/developers/modules) aparecen únicamente en el Wrapped del periodo al que pertenecen.

## Idiomas

El sitio se muestra en español o en inglés de forma predeterminada y usa el idioma del navegador la primera vez. Los números, las fechas y los plurales siguen el idioma. Véase [Añadir un idioma](page:guides/developers/add-a-language).
