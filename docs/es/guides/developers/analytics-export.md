---
title: "Exportación a una base de datos"
summary: "Copie los datos de su instancia a Neo4j, PostgreSQL, MySQL o MongoDB para analizarlos con sus propias herramientas."
order: 50
---

El sitio de git-wrapped es estático y no necesita ninguna base de datos. La orden `git-wrapped export` es un añadido opcional: escribe los datos con los que se construye el sitio en una base de datos que usted administra, para que su equipo pueda consultarlos, cruzarlos con otras fuentes o conectar una herramienta de informes.

## Elija un motor

Los cuatro motores reciben los mismos datos.

| Motor | Cuándo elegirlo |
|---|---|
| **Neo4j** (recomendado) | Las preguntas tratan de relaciones: quién trabaja en cada repositorio, quién revisa a quién, qué conocimiento depende de una sola persona. Las personas, los repositorios y las contribuciones se guardan como un grafo, de modo que estas preguntas se responden sin unir tablas. |
| PostgreSQL | Sus herramientas de informes usan SQL, o ya administra PostgreSQL. Las tablas están normalizadas, con claves foráneas e índices. |
| MySQL | Ya administra MySQL 8.0.19 o posterior. Las tablas son las mismas que en PostgreSQL. MariaDB no está admitido. |
| MongoDB | Su equipo ya trabaja con MongoDB. Cada entidad es una colección con índices y un validador de esquema. |

## 1. Cree la base de datos y su usuario

Utilice una base de datos y un usuario solo para la exportación. La primera exportación crea las tablas, las colecciones o los índices; los permisos siguientes son los que necesita.

### Neo4j

Utilice Neo4j 5 o posterior. La edición Community no tiene roles: todo usuario dispone de todos los derechos sobre el servidor, por lo que conviene dar a la exportación un servidor, o al menos una contraseña, propios. En las ediciones con roles, el usuario necesita leer y escribir en la base de datos y crear en ella índices, restricciones, etiquetas, tipos de relación y nombres de propiedad; el rol predefinido `architect` cubre estos permisos.

### PostgreSQL

```sql
CREATE ROLE wrapped LOGIN PASSWORD 'elija-una-contraseña';
CREATE DATABASE git_wrapped;
-- Con la conexión en git_wrapped:
GRANT USAGE, CREATE ON SCHEMA public TO wrapped;
```

El usuario es propietario de las tablas que crea y no necesita nada más.

### MySQL

```sql
CREATE DATABASE git_wrapped;
CREATE USER 'wrapped'@'%' IDENTIFIED BY 'elija-una-contraseña';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, REFERENCES ON git_wrapped.* TO 'wrapped'@'%';
```

### MongoDB

Utilice MongoDB 4.4 o posterior.

```js
use git_wrapped
db.createUser({ user: 'wrapped', pwd: passwordPrompt(), roles: [{ role: 'readWrite', db: 'git_wrapped' }] })
```

Conceda únicamente `read` a las personas y herramientas que consulten los datos.

## 2. Describa la exportación en la configuración

Añada una sección `analytics` a `config/wrapped.yml`. Solo `instance` es obligatorio.

```yaml
analytics:
  engine: neo4j          # o indíquelo con --to
  instance: my-team      # nombre de esta instancia dentro de la base de datos
```

La configuración nunca contiene la dirección ni la contraseña, solo los nombres de las variables de entorno que las contienen. Todas las opciones figuran en [Exportación a base de datos](page:reference/analytics).

El valor de `instance` separa los datos de varias instancias que comparten una base de datos. Una exportación solo cambia y borra los datos que llevan su nombre. Si cambia el nombre, los datos escritos con el anterior permanecen hasta que los [borre](#borre-los-datos).

## 3. Indique la dirección y la contraseña

```sh
export ANALYTICS_URL=neo4j+s://graph.example.org:7687
export ANALYTICS_USER=neo4j
export ANALYTICS_PASSWORD='...'
```

| Motor | Forma de la dirección |
|---|---|
| Neo4j | `neo4j+s://servidor:7687` (una base de datos distinta de la predeterminada se indica al final: `/nombre`) |
| PostgreSQL | `postgresql://servidor:5432/git_wrapped` |
| MySQL | `mysql://servidor:3306/git_wrapped` |
| MongoDB | `mongodb://servidor:27017/git_wrapped` o `mongodb+srv://cluster/git_wrapped` |

El usuario y la contraseña también pueden formar parte de la dirección, con los caracteres especiales codificados. Con secretos montados como archivos, defina en su lugar `ANALYTICS_URL_FILE` o `ANALYTICS_PASSWORD_FILE` con la ruta del archivo.

### Cifrado de la conexión

La conexión usa TLS y comprueba el certificado del servidor. Sin TLS solo se admite hacia el propio equipo (`localhost`, `127.0.0.1`, `::1`) y hacia los servidores que usted enumere expresamente:

```yaml
analytics:
  instance: my-team
  allow_plaintext_to_hosts: [neo4j]   # los datos y la contraseña viajan sin cifrar a estos servidores
```

Para un certificado emitido por una autoridad propia, defina `NODE_EXTRA_CA_CERTS` con el archivo de esa autoridad.

## 4. Pruebe sin escribir

```sh
git-wrapped export --to neo4j --dry-run
```

Lee las fuentes, aplica `people`, `exclude` y `visibility` e imprime cuántos registros escribiría. No necesita la dirección.

## 5. Exporte

```sh
git-wrapped export --to neo4j --config config/wrapped.yml
```

Para reutilizar los datos que `git-wrapped build` acaba de recoger, sin leer de nuevo las fuentes, añada `--from-cache` (y `--cache`, si la cambió):

```sh
git-wrapped build --config config/wrapped.yml --out dist --cache .wrapped/dataset.json
git-wrapped export --from-cache --cache .wrapped/dataset.json
```

Cada ejecución deja la base de datos igual que los datos actuales: añade lo nuevo, actualiza lo que ha cambiado y borra lo que ya no corresponde, como una persona añadida a `exclude` o un repositorio que queda fuera del filtro. Ejecute las exportaciones de una instancia de una en una.

En PostgreSQL y MySQL toda la exportación es una transacción: quien lee ve los datos anteriores hasta que termina, y una ejecución fallida no deja rastro. En Neo4j y MongoDB los datos se escriben por lotes; si una ejecución se interrumpe, la siguiente la completa.

## Prográmela

### GitHub Actions

Añada la entrada `export-to` al paso que construye el sitio y facilite la dirección y la contraseña como secretos:

```yaml
- uses: didactika/git-wrapped@v1.0.0
  with:
    export-to: neo4j
  env:
    GITHUB_TOKEN: ${{ secrets.WRAPPED_TOKEN }}
    ANALYTICS_URL: ${{ secrets.ANALYTICS_URL }}
    ANALYTICS_PASSWORD: ${{ secrets.ANALYTICS_PASSWORD }}
```

La base de datos debe ser accesible desde el ejecutor, con TLS.

### Docker Compose

La carpeta `deploy/compose` incluye un perfil `analytics` con un servidor Neo4j y un servicio que exporta con la misma frecuencia que la sincronización. Neo4j no publica ningún puerto y solo es accesible desde el servicio de exportación.

1. Escriba una contraseña de al menos ocho caracteres en `secrets/neo4j_password`.
2. Añada a su `wrapped.yml`:

   ```yaml
   analytics:
     instance: my-team
     allow_plaintext_to_hosts: [neo4j]
   ```

3. Arranque:

   ```sh
   docker compose --profile analytics up -d --build
   ```

4. Consulte desde el servidor:

   ```sh
   docker compose exec neo4j cypher-shell -u neo4j
   ```

Para conectar otras herramientas, añádalas a la red `analytics` del proyecto o publique un puerto del servicio `neo4j` en las direcciones que decida.

### Kubernetes y Helm

El chart y los manifiestos no instalan ninguna base de datos: se conectan a una que usted ya tiene. Añada las claves `analytics-url` y `analytics-password` al Secret de la sincronización e indique el motor:

```sh
helm upgrade wrapped deploy/helm/git-wrapped --reuse-values --set sync.analyticsExport=postgresql
```

Con los manifiestos sin Helm, quite el comentario a las variables `ANALYTICS_` de `60-sync.yaml`. La exportación se ejecuta después de cada publicación del sitio.

## Qué se guarda

| Entidad | Campos |
|---|---|
| Instancia | Título del sitio. |
| Persona | Identificador y nombre, como en el sitio. |
| Cuenta | Plataforma, servidor y usuario. |
| Repositorio | Nombre que se muestra en el sitio. |
| Commit | Repositorio, identificador (SHA), autor, fecha, líneas añadidas y borradas, archivos cambiados, si es una fusión, líneas por lenguaje. |
| Solicitud de cambios (pull o merge request) | Repositorio, número, autor, estado, fechas de creación, fusión, cierre y primera revisión, líneas añadidas y borradas. |
| Revisión | Repositorio, número de la solicitud, quien revisa, autor de la solicitud, fecha y estado. |
| Incidencia | Repositorio, número, autor, fechas de creación y cierre. |
| Pipeline | Repositorio, persona, fecha, estado, duración, si reparó uno fallido. |
| Cifras del periodo | Para cada persona, los totales del periodo de la configuración, calculados como en el sitio. |

No se guardan:

- **Direcciones de correo.** Cuando una plataforma identifica a alguien por una dirección, solo se escribe la parte anterior a `@`, como en el sitio. Las direcciones que aparezcan en cualquier otro texto se reducen del mismo modo.
- **Mensajes de commit**, salvo que se defina `commit_messages: true`.
- Código fuente, nombres de archivo, títulos o descripciones de solicitudes e incidencias, tokens y claves.
- Las personas de `exclude`, las que no figuran en `people` cuando `people_mode` es `list` y las que no tienen commits, solicitudes ni revisiones. La revisión de una solicitud escrita por una de ellas se conserva sin el nombre de su autor.

Como en el sitio, los repositorios se identifican por su nombre: dos repositorios con el mismo nombre en fuentes distintas aparecen como uno. Los nombres de más de 255 caracteres y los mensajes de más de 10 000 se acortan.

Con `history: period` solo se recogen los datos del periodo y, por tanto, solo esos datos permanecen en la base de datos.

## Instancias con cifrado

Con `encrypt: true`, el sitio contiene los datos de cada persona cifrados con su propia clave. Una base de datos no puede funcionar así: contiene datos legibles de todo el equipo. Por ello la exportación se niega a ejecutarse si usted no lo indica:

```yaml
analytics:
  instance: my-team
  export_readable_data_of_encrypted_instance: true
```

La exportación nunca escribe la clave maestra, las claves personales ni los enlaces personales. Proteja esa base de datos con el mismo cuidado que la clave maestra: restrinja quién puede acceder, cifre su almacenamiento y sus copias de seguridad e informe a las personas afectadas.

## Borre los datos

Detenga primero la exportación programada y borre después los registros de la instancia.

**Neo4j**

```cypher
MATCH (n:GitWrapped {instance: 'my-team'}) DETACH DELETE n;
```

**PostgreSQL y MySQL**

```sql
DELETE FROM gw_period_stats WHERE instance_id = 'my-team';
DELETE FROM gw_pipeline WHERE instance_id = 'my-team';
DELETE FROM gw_issue WHERE instance_id = 'my-team';
DELETE FROM gw_review WHERE instance_id = 'my-team';
DELETE FROM gw_pull_request WHERE instance_id = 'my-team';
DELETE FROM gw_commit_language WHERE instance_id = 'my-team';
DELETE FROM gw_commit WHERE instance_id = 'my-team';
DELETE FROM gw_language WHERE instance_id = 'my-team';
DELETE FROM gw_repository WHERE instance_id = 'my-team';
DELETE FROM gw_account WHERE instance_id = 'my-team';
DELETE FROM gw_person WHERE instance_id = 'my-team';
DELETE FROM gw_instance WHERE instance_id = 'my-team';
```

**MongoDB**

```js
db.getCollectionNames().filter((n) => n.startsWith('gw_') && n !== 'gw_schema').forEach((n) => db.getCollection(n).deleteMany({ instance: 'my-team' }))
```

Las copias de seguridad de la base de datos conservan los datos hasta que caducan. Para saber qué puede preguntar, consulte las [Consultas de ejemplo](page:reference/analytics-queries).
