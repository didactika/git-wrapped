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
3. **Calcular.** Para cada persona y cada periodo, la compilación calcula las estadísticas, elige el arquetipo y evalúa las insignias. Con `history: all` y un periodo de año natural, crea un Wrapped para cada año con actividad. La clave `years` de la configuración elige cuáles se publican (véase [Configuración](page:reference/configuration)).
4. **Escribir.** Escribe el sitio: la aplicación web, `data/config.json` y un archivo por persona. Con `encrypt: true` cada archivo se cifra con su propia clave.
5. **Comprobar.** Antes de terminar busca secretos en la salida y falla si encuentra alguno, aplica la política de seguridad de contenido y escribe el archivo de cabeceras.

Una sincronización que usted ejecute repite estos pasos de forma programada y publica el resultado. Véase [Despliegue autoalojado](page:guides/developers/self-hosted-deployment).

## Qué se cuenta y cuándo

Cada cifra se cuenta por su propia fecha, en el día que esa fecha es en la zona horaria de la configuración.

| Cifra | Fecha que cuenta |
|---|---|
| Commits, líneas, días, horas y rachas | Fecha del commit. |
| Pull requests abiertos, revisiones recibidas y tiempo hasta la primera revisión | Fecha en que se abrió el pull request. |
| Pull requests fusionados | Fecha de la fusión, aunque el pull request se abriera antes del periodo. |
| Revisiones hechas | Fecha de la revisión, aunque el pull request sea anterior. |
| Incidencias abiertas y cerradas | Fecha de creación y fecha de cierre. |
| Pipelines | Fecha en que se creó el pipeline. |

Los pull requests y las incidencias se seleccionan por su última actualización, de modo que se incluye la actividad reciente sobre los antiguos. Un commit que está en un repositorio y en su bifurcación cuenta una sola vez, en el repositorio original.

## Cuando algo no se puede leer

Nunca se publica un Wrapped al que le falte parte de los datos sin avisar.

- **Los fallos pasajeros** (límites de uso, errores del servidor y de la red) se reintentan, esperando lo que pida la plataforma, hasta dos minutos en cada intento.
- **Un límite de uso agotado** no termina una compilación desde la línea de órdenes, la acción o los contenedores: se espera hasta la hora en que la plataforma repone el límite, hasta 65 minutos en cada espera, y esa hora queda escrita en el registro. Una petición se da por perdida tras cinco esperas de este tipo. La actualización desde el navegador espera como máximo dos minutos. El token de una GitHub App vale una hora: una compilación que dispone de las credenciales de la App crea otro antes de que caduque (véase [Credenciales](page:guides/developers/credentials#recolecciones-largas)).
- **Una función desactivada o no permitida en un repositorio**, como las incidencias o los pipelines, o un repositorio vacío, se omite. La compilación continúa y su registro termina con un resumen de lo que no se ha leído y en qué repositorios.
- **Cualquier otro fallo** detiene la compilación con un mensaje que indica el repositorio y lo que se estaba leyendo. No se publica nada y el sitio anterior se mantiene. La compilación también se detiene cuando la credencial no permite leer los commits de ningún repositorio de una fuente.

Se leen hasta cuatro repositorios a la vez. Estos límites se aplican a cada fuente; cuando se alcanza uno, el registro indica qué ha quedado fuera.

| Elemento | Límite |
|---|---|
| Repositorios de una fuente | 5 000 |
| Commits de un repositorio | 100 000 |
| Pull requests o merge requests de un repositorio | Al menos 20 000 |
| Incidencias de un repositorio | Al menos 20 000 |
| Pipelines de un repositorio | 20 000 |

## El sitio

Al cargarse, el sitio lee `data/config.json`: el título, los idiomas, el periodo, si es una demostración, si está cifrado, los proveedores de acceso y, en una instancia sin cifrado, la lista de administradores. Nunca contiene un secreto.

| Visitante | Qué hace el sitio |
|---|---|
| Sin iniciar sesión | Muestra la pantalla de inicio de sesión y nada más. Una dirección que necesita sesión lleva a ella y le devuelve después. |
| Con sesión de GitHub o GitLab | Busca el archivo de la persona propietaria de esa cuenta y muestra la portada. Si la cuenta es de administración, muestra también el área de administración. |
| Con sesión en una instancia cifrada | Pide al servicio de inicio de sesión el archivo y la clave personales, descarga el archivo cifrado y lo descifra en el navegador. |
| Con un enlace personal | Descarga el archivo cifrado indicado en el enlace y lo descifra con la clave del enlace. |
| Rol de demostración | Abre la persona ficticia o la administración: de una organización sintética en un sitio de demostración y del equipo en una instancia con `demo_user: true`. |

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

Mientras el año anterior es el actual, el año en curso aparece en el selector de años solo cuando tiene actividad. Un año sin actividad no se ofrece.

El año en curso nunca se enfrenta a un año completo: la trayectoria lo compara con los mismos días del año anterior y lo indica, en commits, días activos y racha más larga. Las líneas, las revisiones, los lenguajes y las horas se comparan solo entre años completos. El interruptor **Comparar con el periodo anterior** de la página de datos desactiva toda comparación con un periodo anterior.



Los datos que añade un [módulo](page:guides/developers/modules) aparecen únicamente en el Wrapped del periodo al que pertenecen.

## Idiomas

El sitio se muestra en español o en inglés de forma predeterminada y usa el idioma del navegador la primera vez. Los números, las fechas y los plurales siguen el idioma. Véase [Añadir un idioma](page:guides/developers/add-a-language).
