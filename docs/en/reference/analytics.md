---
title: "Database export"
summary: "Options of the analytics section, of the export command and the structure of the data in each engine."
order: 60
---

See [Export to a database](page:guides/developers/analytics-export) for the steps and [Example queries](page:reference/analytics-queries) for the queries.

## Command

```sh
git-wrapped export --to neo4j|mongodb|mysql|postgresql [--config <yml>] [--cache f] [--from-cache] [--dry-run]
```

| Option | Meaning |
|---|---|
| `--to` | Engine. It overrides `analytics.engine`. |
| `--config` | Configuration file. Default `config/wrapped.yml`. |
| `--from-cache` | Use the data saved by `collect` or `build` instead of reading the sources. If the file does not exist, the sources are read. |
| `--cache` | That file. Default `.wrapped/dataset.json`. |
| `--dry-run` | Print what would be written, without connecting. |

## Options of `analytics`

| Key | Default | Meaning |
|---|---|---|
| `instance` | required | Name of this instance in the database: letters, digits, `.`, `_` and `-`, up to 64 characters. |
| `engine` | none | `neo4j`, `mongodb`, `mysql` or `postgresql`. |
| `url_env` | `ANALYTICS_URL` | Name of the variable with the address. |
| `user_env` | `ANALYTICS_USER` | Name of the variable with the user. In Neo4j the default user is `neo4j`. |
| `password_env` | `ANALYTICS_PASSWORD` | Name of the variable with the password. |
| `commit_messages` | `false` | Store the text of commit messages. |
| `allow_plaintext_to_hosts` | `[]` | Servers, besides the same computer, that may be reached without TLS or without verifying the certificate. |
| `export_readable_data_of_encrypted_instance` | `false` | Required to export an instance with `encrypt: true`. |

Each variable can instead be given as a file, with the name of the variable followed by `_FILE`. An unknown key stops the command.

## PostgreSQL and MySQL

Every table has the column `instance_id`, which is the first part of its primary key and of its foreign keys. Columns marked with `?` can be empty.

| Table | Primary key (after `instance_id`) | Other columns |
|---|---|---|
| `gw_instance` | none | `title` |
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
| `gw_schema` | `id` | `version` (no `instance_id`) |

`gw_review.number` is the number of the reviewed request; `pull_request_number` repeats it when that request is also stored, and is the foreign key to it.

In MySQL the tables use the collation `utf8mb4_0900_bin`, so that names that differ only in capital letters stay apart.

## Neo4j

Every node has the label `GitWrapped`, a second label of its own, and the properties `instance` and `uid`. The other properties are the columns of the table of the same entity above, without `instance_id`; dates are `datetime` values.

Labels: `Instance`, `Person`, `Account`, `Repository`, `Language`, `Commit`, `PullRequest`, `Review`, `Issue`, `Pipeline`, `PeriodStats`.

| Relationship | Properties |
|---|---|
| `(Person)-[:HAS_ACCOUNT]->(Account)` | |
| `(Person)-[:AUTHORED]->(Commit)-[:IN]->(Repository)` | |
| `(Commit)-[:WRITTEN_IN]->(Language)` | `lines` |
| `(Repository)-[:USES]->(Language)` | `lines` |
| `(Person)-[:CONTRIBUTED_TO]->(Repository)` | `commits`, `additions`, `deletions`, `first`, `last` (merge commits are not counted) |
| `(Person)-[:OPENED]->(PullRequest)-[:IN]->(Repository)` | |
| `(Person)-[:OPENED]->(Issue)-[:IN]->(Repository)` | |
| `(Person)-[:SUBMITTED]->(Review)-[:OF]->(PullRequest)` | |
| `(Review)-[:ABOUT]->(Person)` and `(Review)-[:IN]->(Repository)` | |
| `(Person)-[:REVIEWED]->(Person)` | `reviews` |
| `(Person)-[:TRIGGERED]->(Pipeline)-[:IN]->(Repository)` | |
| `(Person)-[:HAS_STATS]->(PeriodStats)` | |

The constraint `gw_uid` and the index `gw_instance` cover the label `GitWrapped`. A node `GitWrappedSchema` holds the version of the structure.

## MongoDB

One collection for each entity: `gw_instance`, `gw_person`, `gw_account`, `gw_repository`, `gw_language`, `gw_commit`, `gw_pull_request`, `gw_review`, `gw_issue`, `gw_pipeline`, `gw_period_stats`, and `gw_schema` with the version of the structure.

Every document has `_id`, `instance` and the fields of the table of the same entity above. Instead of a table of lines per language, each document of `gw_commit` and of `gw_repository` has `languages`, a list of `{ language, line_count }` from most to fewest lines. Each collection has a validator that rejects other fields and other types, and indexes on `instance` and its key.

## Versions of the structure

The database records the version of its structure. A newer release of git-wrapped brings it up to date when it exports; an older release refuses to write into a newer one. An export also refuses to use tables, collections or nodes with its names that it did not create.
