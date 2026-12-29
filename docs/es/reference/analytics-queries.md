---
title: "Consultas de ejemplo"
summary: "Consultas listas para usar sobre los datos exportados en Neo4j, PostgreSQL, MySQL y MongoDB."
order: 65
---

Estas consultas leen los datos que escribe `git-wrapped export` (véase [Exportación a una base de datos](page:guides/developers/analytics-export)). Sustituya `my-team` por el valor de `analytics.instance`. Los nombres de nodos, tablas y colecciones figuran en [Exportación a base de datos](page:reference/analytics).

## Neo4j

Ejecútelas en Neo4j Browser o con `cypher-shell`.

### Commits de cada persona

```cypher
MATCH (p:GitWrapped:Person {instance: 'my-team'})-[:AUTHORED]->(c:Commit)
WHERE NOT c.is_merge
RETURN p.name AS person, count(c) AS commits, sum(c.additions) AS added, sum(c.deletions) AS deleted
ORDER BY commits DESC;
```

### Quién revisa a quién

```cypher
MATCH (a:GitWrapped:Person {instance: 'my-team'})-[r:REVIEWED]->(b:Person)
RETURN a.name AS reviewer, b.name AS author, r.reviews AS reviews
ORDER BY reviews DESC LIMIT 20;
```

### Quién trabaja en cada repositorio

```cypher
MATCH (p:GitWrapped:Person {instance: 'my-team'})-[w:CONTRIBUTED_TO]->(r:Repository)
WITH r, p, w ORDER BY w.commits DESC
RETURN r.name AS repository, count(p) AS people, collect(p.name)[..3] AS most_active, sum(w.commits) AS commits
ORDER BY commits DESC;
```

### Repositorios que dependen de una sola persona

```cypher
MATCH (p:GitWrapped:Person {instance: 'my-team'})-[w:CONTRIBUTED_TO]->(r:Repository)
WITH r, p, w.commits AS commits ORDER BY commits DESC
WITH r, collect(p.name)[0] AS person, max(commits) AS top, sum(commits) AS total
WHERE total > 0
RETURN r.name AS repository, person, round(100.0 * top / total, 1) AS percent_of_commits
ORDER BY percent_of_commits DESC;
```

### Lenguajes de cada repositorio

```cypher
MATCH (r:GitWrapped:Repository {instance: 'my-team'})-[u:USES]->(l:Language)
WITH r, l, u.lines AS lines ORDER BY lines DESC
RETURN r.name AS repository, collect(l.name + ': ' + toString(lines))[..5] AS languages
ORDER BY repository;
```

### Personas que comparten repositorios y no se han revisado

```cypher
MATCH (a:GitWrapped:Person {instance: 'my-team'})-[:CONTRIBUTED_TO]->(r:Repository)<-[:CONTRIBUTED_TO]-(b:Person)
WHERE a.id < b.id AND NOT (a)-[:REVIEWED]-(b)
RETURN a.name AS first_person, b.name AS second_person, collect(r.name) AS shared_repositories
ORDER BY size(shared_repositories) DESC LIMIT 10;
```

### Horas hasta la fusión, por repositorio

```cypher
MATCH (p:GitWrapped:PullRequest {instance: 'my-team'})-[:IN]->(r:Repository)
WHERE p.merged_at IS NOT NULL
RETURN r.name AS repository, count(p) AS merged, round(avg(duration.inSeconds(p.created_at, p.merged_at).seconds / 3600.0), 1) AS average_hours
ORDER BY average_hours DESC;
```

### Commits por mes

```cypher
MATCH (c:GitWrapped:Commit {instance: 'my-team'})
WHERE NOT c.is_merge
RETURN c.committed_at.year AS year, c.committed_at.month AS month, count(c) AS commits
ORDER BY year, month;
```

### Éxito de los pipelines, por repositorio

```cypher
MATCH (p:GitWrapped:Pipeline {instance: 'my-team'})-[:IN]->(r:Repository)
RETURN r.name AS repository, count(p) AS runs, round(100.0 * sum(CASE p.status WHEN 'success' THEN 1 ELSE 0 END) / count(p), 1) AS success_percent
ORDER BY success_percent;
```

## PostgreSQL

Las fechas se guardan como `timestamptz`.

### Commits de cada persona

```sql
SELECT p.name, count(*) AS commits, sum(c.additions) AS added, sum(c.deletions) AS deleted
FROM gw_commit c
JOIN gw_person p ON p.instance_id = c.instance_id AND p.id = c.person_id
WHERE c.instance_id = 'my-team' AND NOT c.is_merge
GROUP BY p.id, p.name
ORDER BY commits DESC;
```

### Quién revisa a quién

```sql
SELECT reviewer.name AS reviewer, author.name AS author, count(*) AS reviews
FROM gw_review r
JOIN gw_person reviewer ON reviewer.instance_id = r.instance_id AND reviewer.id = r.reviewer_id
JOIN gw_person author ON author.instance_id = r.instance_id AND author.id = r.author_id
WHERE r.instance_id = 'my-team' AND r.reviewer_id <> r.author_id
GROUP BY reviewer.name, author.name
ORDER BY reviews DESC LIMIT 20;
```

### Quién trabaja en cada repositorio

```sql
SELECT c.repository, count(DISTINCT c.person_id) AS people, count(*) AS commits
FROM gw_commit c
WHERE c.instance_id = 'my-team' AND NOT c.is_merge
GROUP BY c.repository
ORDER BY commits DESC;
```

### Repositorios que dependen de una sola persona

```sql
WITH totals AS (
  SELECT repository, person_id, count(*) AS commits
  FROM gw_commit WHERE instance_id = 'my-team' AND NOT is_merge
  GROUP BY repository, person_id
), ranked AS (
  SELECT repository, person_id, commits,
         sum(commits) OVER (PARTITION BY repository) AS total,
         row_number() OVER (PARTITION BY repository ORDER BY commits DESC) AS position
  FROM totals
)
SELECT r.repository, p.name, round(100.0 * r.commits / r.total, 1) AS percent_of_commits
FROM ranked r
JOIN gw_person p ON p.instance_id = 'my-team' AND p.id = r.person_id
WHERE r.position = 1
ORDER BY percent_of_commits DESC;
```

### Lenguajes de cada repositorio

```sql
SELECT repository, language, sum(line_count) AS lines,
       round(100.0 * sum(line_count) / sum(sum(line_count)) OVER (PARTITION BY repository), 1) AS percent
FROM gw_commit_language
WHERE instance_id = 'my-team'
GROUP BY repository, language
ORDER BY repository, lines DESC;
```

### Horas hasta la primera revisión y hasta la fusión, por repositorio

```sql
SELECT repository, count(*) AS pull_requests,
       round(avg(extract(epoch FROM first_review_at - created_at) / 3600)::numeric, 1) AS hours_to_first_review,
       round(avg(extract(epoch FROM merged_at - created_at) / 3600)::numeric, 1) AS hours_to_merge
FROM gw_pull_request
WHERE instance_id = 'my-team'
GROUP BY repository
ORDER BY hours_to_merge DESC NULLS LAST;
```

### Commits por mes

```sql
SELECT to_char(date_trunc('month', committed_at AT TIME ZONE 'UTC'), 'YYYY-MM') AS month, count(*) AS commits
FROM gw_commit
WHERE instance_id = 'my-team' AND NOT is_merge
GROUP BY 1
ORDER BY 1;
```

### Éxito de los pipelines, por repositorio

```sql
SELECT repository, count(*) AS runs,
       round(100.0 * count(*) FILTER (WHERE status = 'success') / count(*), 1) AS success_percent,
       round(avg(duration_seconds)) AS average_seconds
FROM gw_pipeline
WHERE instance_id = 'my-team'
GROUP BY repository
ORDER BY success_percent;
```

### Cifras del periodo actual de cada persona

```sql
SELECT p.name, s.period_label, s.commits, s.active_days, s.longest_streak, s.pull_requests_merged, s.reviews_given
FROM gw_period_stats s
JOIN gw_person p ON p.instance_id = s.instance_id AND p.id = s.person_id
WHERE s.instance_id = 'my-team'
ORDER BY s.commits DESC;
```

## MySQL

Las fechas se guardan en UTC como `DATETIME(3)`.

### Commits de cada persona

```sql
SELECT p.name, COUNT(*) AS commits, SUM(c.additions) AS added, SUM(c.deletions) AS deleted
FROM gw_commit c
JOIN gw_person p ON p.instance_id = c.instance_id AND p.id = c.person_id
WHERE c.instance_id = 'my-team' AND NOT c.is_merge
GROUP BY p.id, p.name
ORDER BY commits DESC;
```

### Quién revisa a quién

```sql
SELECT reviewer.name AS reviewer, author.name AS author, COUNT(*) AS reviews
FROM gw_review r
JOIN gw_person reviewer ON reviewer.instance_id = r.instance_id AND reviewer.id = r.reviewer_id
JOIN gw_person author ON author.instance_id = r.instance_id AND author.id = r.author_id
WHERE r.instance_id = 'my-team' AND r.reviewer_id <> r.author_id
GROUP BY reviewer.name, author.name
ORDER BY reviews DESC LIMIT 20;
```

### Quién trabaja en cada repositorio

```sql
SELECT repository, COUNT(DISTINCT person_id) AS people, COUNT(*) AS commits
FROM gw_commit
WHERE instance_id = 'my-team' AND NOT is_merge
GROUP BY repository
ORDER BY commits DESC;
```

### Repositorios que dependen de una sola persona

```sql
WITH totals AS (
  SELECT repository, person_id, COUNT(*) AS commits
  FROM gw_commit WHERE instance_id = 'my-team' AND NOT is_merge
  GROUP BY repository, person_id
), ranked AS (
  SELECT repository, person_id, commits,
         SUM(commits) OVER (PARTITION BY repository) AS total,
         ROW_NUMBER() OVER (PARTITION BY repository ORDER BY commits DESC) AS position_in_repository
  FROM totals
)
SELECT r.repository, p.name, ROUND(100 * r.commits / r.total, 1) AS percent_of_commits
FROM ranked r
JOIN gw_person p ON p.instance_id = 'my-team' AND p.id = r.person_id
WHERE r.position_in_repository = 1
ORDER BY percent_of_commits DESC;
```

### Lenguajes de cada repositorio

```sql
SELECT repository, language, SUM(line_count) AS line_total,
       ROUND(100 * SUM(line_count) / SUM(SUM(line_count)) OVER (PARTITION BY repository), 1) AS percent
FROM gw_commit_language
WHERE instance_id = 'my-team'
GROUP BY repository, language
ORDER BY repository, line_total DESC;
```

### Horas hasta la primera revisión y hasta la fusión, por repositorio

```sql
SELECT repository, COUNT(*) AS pull_requests,
       ROUND(AVG(TIMESTAMPDIFF(SECOND, created_at, first_review_at)) / 3600, 1) AS hours_to_first_review,
       ROUND(AVG(TIMESTAMPDIFF(SECOND, created_at, merged_at)) / 3600, 1) AS hours_to_merge
FROM gw_pull_request
WHERE instance_id = 'my-team'
GROUP BY repository
ORDER BY hours_to_merge DESC;
```

### Commits por mes

```sql
SELECT DATE_FORMAT(committed_at, '%Y-%m') AS month, COUNT(*) AS commits
FROM gw_commit
WHERE instance_id = 'my-team' AND NOT is_merge
GROUP BY month
ORDER BY month;
```

### Éxito de los pipelines, por repositorio

```sql
SELECT repository, COUNT(*) AS runs,
       ROUND(100 * SUM(status = 'success') / COUNT(*), 1) AS success_percent,
       ROUND(AVG(duration_seconds)) AS average_seconds
FROM gw_pipeline
WHERE instance_id = 'my-team'
GROUP BY repository
ORDER BY success_percent;
```

### Cifras del periodo actual de cada persona

```sql
SELECT p.name, s.period_label, s.commits, s.active_days, s.longest_streak, s.pull_requests_merged, s.reviews_given
FROM gw_period_stats s
JOIN gw_person p ON p.instance_id = s.instance_id AND p.id = s.person_id
WHERE s.instance_id = 'my-team'
ORDER BY s.commits DESC;
```

## MongoDB

Ejecútelas en `mongosh`, conectado a la base de datos de la exportación.

### Commits de cada persona

```js
db.gw_commit.aggregate([
  { $match: { instance: 'my-team', is_merge: false } },
  { $group: { _id: '$person_id', commits: { $sum: 1 }, added: { $sum: '$additions' }, deleted: { $sum: '$deletions' } } },
  { $sort: { commits: -1 } },
])
```

### Quién revisa a quién

```js
db.gw_review.aggregate([
  { $match: { instance: 'my-team', author_id: { $ne: null }, $expr: { $ne: ['$reviewer_id', '$author_id'] } } },
  { $group: { _id: { reviewer: '$reviewer_id', author: '$author_id' }, reviews: { $sum: 1 } } },
  { $sort: { reviews: -1 } },
  { $limit: 20 },
])
```

### Quién trabaja en cada repositorio

```js
db.gw_commit.aggregate([
  { $match: { instance: 'my-team', is_merge: false } },
  { $group: { _id: '$repository', people: { $addToSet: '$person_id' }, commits: { $sum: 1 } } },
  { $project: { commits: 1, people: { $size: '$people' } } },
  { $sort: { commits: -1 } },
])
```

### Repositorios que dependen de una sola persona

```js
db.gw_commit.aggregate([
  { $match: { instance: 'my-team', is_merge: false } },
  { $group: { _id: { repository: '$repository', person: '$person_id' }, commits: { $sum: 1 } } },
  { $sort: { commits: -1 } },
  { $group: { _id: '$_id.repository', person: { $first: '$_id.person' }, top: { $first: '$commits' }, total: { $sum: '$commits' } } },
  { $project: { person: 1, percent_of_commits: { $round: [{ $multiply: [100, { $divide: ['$top', '$total'] }] }, 1] } } },
  { $sort: { percent_of_commits: -1 } },
])
```

### Lenguajes de cada repositorio

```js
db.gw_repository.find({ instance: 'my-team' }, { _id: 0, name: 1, languages: 1 }).sort({ name: 1 })
```

### Horas hasta la fusión, por repositorio

```js
db.gw_pull_request.aggregate([
  { $match: { instance: 'my-team', merged_at: { $ne: null } } },
  { $group: { _id: '$repository', merged: { $sum: 1 }, average_hours: { $avg: { $divide: [{ $subtract: ['$merged_at', '$created_at'] }, 3600000] } } } },
  { $sort: { average_hours: -1 } },
])
```

### Commits por mes

```js
db.gw_commit.aggregate([
  { $match: { instance: 'my-team', is_merge: false } },
  { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$committed_at' } }, commits: { $sum: 1 } } },
  { $sort: { _id: 1 } },
])
```

### Éxito de los pipelines, por repositorio

```js
db.gw_pipeline.aggregate([
  { $match: { instance: 'my-team' } },
  { $group: { _id: '$repository', runs: { $sum: 1 }, successful: { $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] } } } },
  { $project: { runs: 1, success_percent: { $round: [{ $multiply: [100, { $divide: ['$successful', '$runs'] }] }, 1] } } },
  { $sort: { success_percent: 1 } },
])
```

### Cifras del periodo actual, con el nombre de cada persona

```js
db.gw_period_stats.aggregate([
  { $match: { instance: 'my-team' } },
  { $lookup: { from: 'gw_person', let: { id: '$person_id' }, pipeline: [{ $match: { instance: 'my-team', $expr: { $eq: ['$id', '$$id'] } } }], as: 'person' } },
  { $project: { _id: 0, name: { $first: '$person.name' }, commits: 1, active_days: 1, longest_streak: 1, reviews_given: 1 } },
  { $sort: { commits: -1 } },
])
```
