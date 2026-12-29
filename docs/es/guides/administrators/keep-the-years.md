---
title: "Conservar los años cerrados"
summary: "El archivo de años calculados: cómo activarlo, dónde se guarda, cómo reconstruir o borrar un año y cómo cambiar la clave maestra."
order: 23
---

De forma predeterminada, cada compilación vuelve a calcular todos los años a partir de las fuentes. Un repositorio eliminado, una credencial que ya no funciona o una cuenta que ha cambiado eliminan entonces parte del historial. Con el **archivo**, lo calculado sobre cada persona y año se conserva una vez cerrado el año, y las compilaciones posteriores lo leen de allí.

El archivo está desactivado mientras la configuración no lo pida. Requiere `period.mode: calendar-year` y `history: all`.

```yaml
archive:
  dir: ../archive   # relativo a la carpeta de este archivo
```

Un año queda cerrado cuando ha terminado y el Wrapped actual es el de un año posterior (véase `period.rollover`). El año en curso nunca se archiva. El archivo contiene, por cada persona y año cerrado, el Wrapped y las cifras de la administración. No contiene commits, direcciones de correo ni tokens.

## Qué hace la compilación con él

- Un año cerrado que aún no está archivado se calcula y se añade.
- Cada compilación sigue leyendo todas las fuentes. El archivo cubre lo que ya no dan.
- Un año archivado se publica tal como se archivó, también cuando las fuentes dan otra cosa, por ejemplo después de añadir una fuente, un repositorio o un grupo. El registro de la compilación indica cuántos años difieren; una reconstrucción los calcula con lo añadido.
- Una compilación que falla no cambia nada del archivo.

Cada entrada registra la versión de las estadísticas y los datos con los que se calculó: las cuentas y alias de la persona, `exclude`, las reglas y la zona horaria. Cuando alguno es anterior o distinto, el registro y la página **Años** indican los años afectados. Solo un año incompleto se reconstruye por sí solo.

## Años incompletos

Cuando no se puede leer algo que cuenta en las cifras, como un repositorio que rechaza la lectura o un límite que se alcanza, la compilación continúa y los años calculados entonces se archivan como incompletos. El registro de la compilación y la página **Años** indican cuáles son. Una compilación posterior sustituye un año incompleto en cuanto lee al menos los mismos commits, pull requests y revisiones que tiene el archivo. Un repositorio vacío, una función desactivada y un aviso sobre un nombre o un alias no dejan un año incompleto.

## Reconstruir un año

Ejecute una compilación con `--rebuild-years all` o `--rebuild-years 2024,2025` mientras las fuentes existan. Un año para el que las fuentes dan ahora menos commits, pull requests o revisiones que el archivo se conserva como está; añada `--force` para reemplazarlo.

## Borrar a una persona

Una persona excluida, o que ya no está en `people` con `people_mode: list`, no se publica ni se cuenta, pero el archivo conserva sus años. El registro de la compilación indica cuántas personas están en ese caso. Ejecute una compilación con `--forget <identificador>` para borrar sus años. Si las fuentes aún tienen actividad de esa persona, añádala antes a `exclude`; de lo contrario, una compilación posterior la archivará de nuevo.

## En GitHub Actions

El archivo se guarda en la rama `wrapped-archive` del repositorio que ejecuta el workflow, nunca en el repositorio del sitio. Copie [`deploy/github/wrapped-with-archive.yml`](https://github.com/didactika/git-wrapped/blob/main/deploy/github/wrapped-with-archive.yml) y use `archive: { dir: ../archive }`.

El workflow tiene dos trabajos:

| Trabajo | Permiso | Qué hace |
|---|---|---|
| `build` | `contents: read` | Trae la rama, compila el sitio y entrega el archivo como un artefacto que dura un día. Si la rama existe y no puede leerse, se detiene. |
| `keep-archive` | `contents: write` | No ejecuta código de git-wrapped. Acepta solo los ficheros de un archivo y reemplaza la rama por un único commit, solo si nada la ha cambiado desde que la compilación la leyó. |

La Action admite las entradas `rebuild-years`, `force` y `forget`, y el workflow las ofrece al ejecutarlo a mano. Solo se ejecuta desde la rama predeterminada.

Si un ruleset del repositorio o de la organización prohíbe los envíos forzados, excluya de él la rama `wrapped-archive`.

## Autoalojado

Use `archive: { dir: /archive }`. Docker Compose y los manifiestos de Kubernetes montan allí un volumen privado; en Helm establezca `sync.archive.enabled=true`. Solo la sincronización lo monta. Haga copias de seguridad: cuando una fuente desaparece, es la única copia.

## Quién puede leerlo

En una instancia con `encrypt: true` cada fichero se cifra con la clave maestra, con una clave por persona y año, y los nombres de los ficheros no dicen nada. Quien pueda leer la rama o el volumen obtiene solo texto cifrado.

Sin cifrado, los ficheros son texto legible. En GitHub Actions, cuando el repositorio no es privado, un archivo sin cifrar se admite solo si todo lo que lee la instancia es público, y contiene únicamente los años publicados; en otro caso, la compilación se detiene.

Un commit reemplazado por un envío forzado puede seguir accesible en GitHub por su SHA durante un tiempo. Una entrada borrada de un archivo cifrado solo puede abrirse entonces con la clave maestra que la escribió. Para asegurarse de que nadie la abra, [cambie la clave maestra](#cambiar-la-clave-maestra) y elimine la anterior; para que GitHub elimine además los commits antiguos, solicítelo al soporte de GitHub.

## Cambiar la clave maestra

Una compilación con otra clave maestra se detiene y no sobrescribe nada. Para cambiar la clave:

1. Establezca en `WRAPPED_MASTER_KEY` la clave nueva y en `WRAPPED_MASTER_KEY_PREVIOUS` la anterior.
2. Ejecute una compilación. Cifra todo el archivo con la clave nueva.
3. Elimine `WRAPPED_MASTER_KEY_PREVIOUS`.

Perder la clave maestra supone perder los años archivados. Guarde una copia en un gestor de secretos.

## Un archivo dañado

Un fichero ausente, alterado o fuera de su lugar detiene la compilación, que indica cuál es. Restaure la rama o el volumen desde una copia.
