---
title: "Exportación a base de datos"
summary: "Opciones de la sección analytics, de la orden export y estructura de los datos en cada motor."
order: 60
---

Consulte los pasos en [Exportación a una base de datos](page:guides/developers/analytics-export) y las consultas en [Consultas de ejemplo](page:reference/analytics-queries).

## Orden

```sh
git-wrapped export --to neo4j|mongodb|mysql|postgresql [--config <yml>] [--cache f] [--from-cache] [--dry-run]
```

| Opción | Significado |
|---|---|
| `--to` | Motor. Sustituye a `analytics.engine`. |
| `--config` | Archivo de configuración. Por defecto `config/wrapped.yml`. |
| `--from-cache` | Usa los datos guardados por `collect` o `build` en lugar de leer las fuentes. Si el archivo no existe, se leen las fuentes. |
| `--cache` | Ese archivo. Por defecto `.wrapped/dataset.json`. |
| `--dry-run` | Imprime lo que se escribiría, sin conectarse. |

## Opciones de `analytics`

| Clave | Valor por defecto | Significado |
|---|---|---|
| `instance` | obligatorio | Nombre de esta instancia en la base de datos: letras, cifras, `.`, `_` y `-`, hasta 64 caracteres. |
| `engine` | ninguno | `neo4j`, `mongodb`, `mysql` o `postgresql`. |
| `url_env` | `ANALYTICS_URL` | Nombre de la variable con la dirección. |
| `user_env` | `ANALYTICS_USER` | Nombre de la variable con el usuario. En Neo4j el usuario por defecto es `neo4j`. |
| `password_env` | `ANALYTICS_PASSWORD` | Nombre de la variable con la contraseña. |
| `commit_messages` | `false` | Guarda el texto de los mensajes de commit. |
| `allow_plaintext_to_hosts` | `[]` | Servidores, además del propio equipo, a los que se puede acceder sin TLS o sin comprobar el certificado. |
| `export_readable_data_of_encrypted_instance` | `false` | Obligatorio para exportar una instancia con `encrypt: true`. |

Cada variable puede facilitarse en su lugar como un archivo, con el nombre de la variable seguido de `_FILE`. Una clave desconocida detiene la orden.

## PostgreSQL y MySQL

Todas las tablas tienen la columna `instance_id`, que es la primera parte de su clave primaria y de sus claves foráneas. Las columnas marcadas con `?` pueden estar vacías.

| Tabla | Clave primaria (tras `instance_id`) | Otras columnas |
|---|---|---|
| `gw_instance` | ninguna | `title` |
| `gw_person` | `id` | `name` |
| `gw_account` | `uid` | `person_id`, `platform`, `host?`, `login` |
| `gw_repository` | `name` | |
| `gw_language` | `name` | |
| `gw_commit` | `repository`, `sha` | `person_id`, `committed_at`, `additions`, `deletions`, `changed_files`, `is_merge`, `message?` |
| `gw_commit_language` | `repository`, `sha`, `language` | `line_count` |
| `gw_pull_request` | `repository`, `number` | `person_id`, `state`, `created_at`, `merged_at?`, `closed_at?`, `first_review_at?`, `additions`, `deletions` |
| `gw_review` | `uid` | `repository`, `number`, `pull_request_number?`, `reviewer_id`, `author_id?`, `submitted_at`, `state` |
| `gw_issue` | `repository`, `number` | `person_id`, `created_at`, `closed_at?` |
| `gw_pipeline` | `uid` | `repository`, `person_id`, `ran_at`, `status`, `duration_seconds?`, `fixed` |
| `gw_period_stats` | `person_id`, `period_label` | `start_date`, `end_date`, `commits`, `additions`, `deletions`, `changed_files`, `repositories`, `active_days`, `longest_streak`, `pull_requests_opened?`, `pull_requests_merged?`, `reviews_given?`, `reviews_received?`, `issues_opened?`, `issues_closed?`, `pipelines?`, `success_percent?` |
| `gw_schema` | `id` | `version` (sin `instance_id`) |

`gw_review.number` es el número de la solicitud revisada; `pull_request_number` lo repite cuando esa solicitud también está guardada, y es la clave foránea hacia ella.

En MySQL las tablas usan la intercalación `utf8mb4_0900_bin`, de modo que los nombres que solo difieren en las mayúsculas se mantienen separados.

## Neo4j

Todos los nodos tienen la etiqueta `GitWrapped`, una segunda etiqueta propia y las propiedades `instance` y `uid`. Las demás propiedades son las columnas de la tabla de la misma entidad, sin `instance_id`; las fechas son valores `datetime`.

Etiquetas: `Instance`, `Person`, `Account`, `Repository`, `Language`, `Commit`, `PullRequest`, `Review`, `Issue`, `Pipeline`, `PeriodStats`.

| Relación | Propiedades |
|---|---|
| `(Person)-[:HAS_ACCOUNT]->(Account)` | |
| `(Person)-[:AUTHORED]->(Commit)-[:IN]->(Repository)` | |
| `(Commit)-[:WRITTEN_IN]->(Language)` | `lines` |
| `(Repository)-[:USES]->(Language)` | `lines` |
| `(Person)-[:CONTRIBUTED_TO]->(Repository)` | `commits`, `additions`, `deletions`, `first`, `last` (no se cuentan los commits de fusión) |
| `(Person)-[:OPENED]->(PullRequest)-[:IN]->(Repository)` | |
| `(Person)-[:OPENED]->(Issue)-[:IN]->(Repository)` | |
| `(Person)-[:SUBMITTED]->(Review)-[:OF]->(PullRequest)` | |
| `(Review)-[:ABOUT]->(Person)` y `(Review)-[:IN]->(Repository)` | |
| `(Person)-[:REVIEWED]->(Person)` | `reviews` |
| `(Person)-[:TRIGGERED]->(Pipeline)-[:IN]->(Repository)` | |
| `(Person)-[:HAS_STATS]->(PeriodStats)` | |

La restricción `gw_uid` y el índice `gw_instance` cubren la etiqueta `GitWrapped`. Un nodo `GitWrappedSchema` contiene la versión de la estructura.

## MongoDB

Una colección por entidad: `gw_instance`, `gw_person`, `gw_account`, `gw_repository`, `gw_language`, `gw_commit`, `gw_pull_request`, `gw_review`, `gw_issue`, `gw_pipeline`, `gw_period_stats`, y `gw_schema` con la versión de la estructura.

Cada documento tiene `_id`, `instance` y los campos de la tabla de la misma entidad. En lugar de una tabla de líneas por lenguaje, cada documento de `gw_commit` y de `gw_repository` tiene `languages`, una lista de `{ language, line_count }` de más a menos líneas. Cada colección tiene un validador que rechaza otros campos y otros tipos, e índices sobre `instance` y su clave.

## Versiones de la estructura

La base de datos anota la versión de su estructura. Una versión más reciente de git-wrapped la actualiza al exportar; una versión anterior se niega a escribir en una más reciente. La exportación también se niega a utilizar tablas, colecciones o nodos con sus nombres que no haya creado ella.
