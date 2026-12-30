---
title: "Export to a database"
summary: "Copy the data of your instance into Neo4j, PostgreSQL, MySQL or MongoDB to analyse it with your own tools."
order: 50
---

The site of git-wrapped is static and needs no database. The command `git-wrapped export` is an optional addition: it writes the data from which the site is built into a database that you run, so that your team can query it, cross it with other sources or connect a reporting tool.

## Choose an engine

All four engines receive the same data.

| Engine | Choose it when |
|---|---|
| **Neo4j** (recommended) | The questions are about relationships: who works on which repository, who reviews whom, which knowledge depends on one person. People, repositories and contributions are stored as a graph, so these questions are answered without joining tables. |
| PostgreSQL | Your reporting tools speak SQL, or you already run PostgreSQL. Tables are normalised, with foreign keys and indexes. |
| MySQL | You already run MySQL 8.0.19 or later. The tables are the same as in PostgreSQL. MariaDB is not supported. |
| MongoDB | Your team already works with MongoDB. Each entity is a collection with indexes and a schema validator. |

## 1. Create the database and its user

Use a database, and a user, for the export only. The first export creates the tables, collections or indexes; the permissions below are the ones it needs.

### Neo4j

Use Neo4j 5 or later. The Community edition has no roles: every user has full rights over the server, so give the export a server, or at least a password, of its own. In editions with roles, the user needs to read and write the database and to create indexes, constraints, labels, relationship types and property names in it; the built-in role `architect` covers these.

### PostgreSQL

```sql
CREATE ROLE wrapped LOGIN PASSWORD 'choose-a-password';
CREATE DATABASE git_wrapped;
-- Connected to git_wrapped:
GRANT USAGE, CREATE ON SCHEMA public TO wrapped;
```

The user owns the tables that it creates and needs nothing else.

### MySQL

```sql
CREATE DATABASE git_wrapped;
CREATE USER 'wrapped'@'%' IDENTIFIED BY 'choose-a-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, REFERENCES ON git_wrapped.* TO 'wrapped'@'%';
```

### MongoDB

Use MongoDB 4.4 or later.

```js
use git_wrapped
db.createUser({ user: 'wrapped', pwd: passwordPrompt(), roles: [{ role: 'readWrite', db: 'git_wrapped' }] })
```

Grant only `read` to the people and tools that query the data.

## 2. Describe the export in the configuration

Add an `analytics` section to `config/wrapped.yml`. Only `instance` is required.

```yaml
analytics:
  engine: neo4j          # or give it with --to
  instance: my-team      # name of this instance inside the database
```

The configuration never holds the address or the password, only the names of the environment variables that hold them. All the options are in [Database export](page:reference/analytics).

The value of `instance` separates the data of several instances that share a database. An export changes and deletes only the data that carries its own name. If you change the name, the data written under the previous one remains until you [delete it](#delete-the-data).

## 3. Give the address and the password

```sh
export ANALYTICS_URL=neo4j+s://graph.example.org:7687
export ANALYTICS_USER=neo4j
export ANALYTICS_PASSWORD='...'
```

| Engine | Form of the address |
|---|---|
| Neo4j | `neo4j+s://server:7687` (a database name other than the default goes at the end: `/name`) |
| PostgreSQL | `postgresql://server:5432/git_wrapped` |
| MySQL | `mysql://server:3306/git_wrapped` |
| MongoDB | `mongodb://server:27017/git_wrapped` or `mongodb+srv://cluster/git_wrapped` |

The user and the password can also be part of the address, with special characters percent-encoded. With secrets mounted as files, set `ANALYTICS_URL_FILE` or `ANALYTICS_PASSWORD_FILE` to the path of the file instead.

### Encryption of the connection

The connection uses TLS and verifies the certificate of the server. Without TLS it is accepted only towards the same computer (`localhost`, `127.0.0.1`, `::1`) and towards the servers that you list expressly:

```yaml
analytics:
  instance: my-team
  allow_plaintext_to_hosts: [neo4j]   # data and password travel unencrypted to these servers
```

For a certificate issued by your own authority, set `NODE_EXTRA_CA_CERTS` to the file of that authority.

## 4. Try it without writing

```sh
git-wrapped export --to neo4j --dry-run
```

It reads the sources, applies `people`, `exclude` and `visibility`, and prints how many records it would write. It does not need the address.

## 5. Export

```sh
git-wrapped export --to neo4j --config config/wrapped.yml
```

To reuse the data that `git-wrapped build` has just collected, without reading the sources again, add `--from-cache` (and `--cache`, if you changed it):

```sh
git-wrapped build --config config/wrapped.yml --out dist --cache .wrapped/dataset.json
git-wrapped export --from-cache --cache .wrapped/dataset.json
```

Each run leaves the database equal to the current data: it adds what is new, updates what changed and deletes what no longer belongs, such as a person added to `exclude` or a repository left out of the filter. Run one export of an instance at a time.

In PostgreSQL and MySQL the whole export is one transaction: readers see the previous data until it ends, and a failed run leaves no trace. In Neo4j and MongoDB the data is written in batches; if a run is interrupted, the next one completes it.

## Schedule it

### GitHub Actions

Add the `export-to` input to the step that builds the site, and give the address and the password as secrets:

```yaml
- uses: didactika/git-wrapped@v1.0.0
  with:
    export-to: neo4j
  env:
    GITHUB_TOKEN: ${{ secrets.WRAPPED_TOKEN }}
    ANALYTICS_URL: ${{ secrets.ANALYTICS_URL }}
    ANALYTICS_PASSWORD: ${{ secrets.ANALYTICS_PASSWORD }}
```

The database must be reachable from the runner, with TLS.

### Docker Compose

The `deploy/compose` folder has an `analytics` profile with a Neo4j server and a service that exports on the same schedule as the synchronisation. Neo4j publishes no port and is reachable only from the export service.

1. Write a password of at least eight characters in `secrets/neo4j_password`.
2. Add to your `wrapped.yml`:

   ```yaml
   analytics:
     instance: my-team
     allow_plaintext_to_hosts: [neo4j]
   ```

3. Start it:

   ```sh
   docker compose --profile analytics up -d --build
   ```

4. Query it from the server:

   ```sh
   docker compose exec neo4j cypher-shell -u neo4j
   ```

To connect other tools, add them to the `analytics` network of the project, or publish a port of the `neo4j` service on the addresses that you choose.

### Kubernetes and Helm

The chart and the manifests do not install a database: they connect to one that you already have. Add the keys `analytics-url` and `analytics-password` to the Secret of the synchronisation and set the engine:

```sh
helm upgrade wrapped deploy/helm/git-wrapped --reuse-values --set sync.analyticsExport=postgresql
```

With the plain manifests, uncomment the `ANALYTICS_` variables in `60-sync.yaml`. The export runs after each publication of the site.

## What is stored

| Entity | Fields |
|---|---|
| Instance | Title of the site. |
| Person | Identifier and name, as on the site. |
| Account | Platform, server and user name. |
| Repository | Name shown on the site. |
| Commit | Repository, identifier (SHA), author, date, lines added and deleted, files changed, whether it is a merge, lines per language. |
| Pull or merge request | Repository, number, author, state, dates of creation, merge, closing and first review, lines added and deleted. |
| Review | Repository, number of the request, reviewer, author of the request, date and state. |
| Issue | Repository, number, author, dates of creation and closing. |
| Pipeline | Repository, person, date, state, duration, whether it repaired a failed one. |
| Figures of the period | For each person, the totals of the period of the configuration, computed as on the site. |

Not stored:

- **E-mail addresses.** Where a platform identifies someone by an address, only the part before `@` is written, as on the site. Addresses inside any other text are reduced in the same way.
- **Commit messages**, unless `commit_messages: true` is set.
- Source code, file names, titles or descriptions of requests and issues, tokens and keys.
- People in `exclude`, people outside `people` when `people_mode` is `list`, and people with no commits, requests or reviews. A review of a request written by one of them is kept without the name of its author.

As on the site, repositories are identified by their name: two repositories with the same name in different sources appear as one. Names longer than 255 characters and messages longer than 10,000 characters are shortened.

With `history: period`, only the data of the period is collected, and therefore only that data remains in the database.

## Instances with encryption

With `encrypt: true`, the site holds each person's data encrypted with their own key. A database cannot work that way: it holds readable data of the whole team. The export therefore refuses to run unless you state it:

```yaml
analytics:
  instance: my-team
  export_readable_data_of_encrypted_instance: true
```

The export never writes the master key, the personal keys or the personal links. Protect that database as carefully as the master key: restrict who can reach it, encrypt its storage and its backups, and tell the people concerned.

## Delete the data

Stop the scheduled export first; then delete the records of the instance.

**Neo4j**

```cypher
MATCH (n:GitWrapped {instance: 'my-team'}) DETACH DELETE n;
```

**PostgreSQL and MySQL**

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

Backups of the database keep the data until they expire. For ideas of what to ask, see [Example queries](page:reference/analytics-queries).
