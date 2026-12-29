---
title: "Keep the closed years"
summary: "The archive of computed years: how to turn it on, where it is kept, how to rebuild or delete a year and how to change the master key."
order: 23
---

By default every build computes every year again from the sources. A repository that has been deleted, a credential that no longer works or an account that has changed then removes part of the history. With the **archive**, what was computed about each person and year is kept once the year is closed, and later builds read it from there.

The archive is off until the configuration asks for it. It needs `period.mode: calendar-year` and `history: all`.

```yaml
archive:
  dir: ../archive   # relative to the folder of this file
```

A year is closed once it has ended and the current Wrapped is that of a later year (see `period.rollover`). The year in progress is never archived. The archive holds, for each person and closed year, the Wrapped and the figures of the administration. It holds no commits, e-mail addresses or tokens.

## What the build does with it

- A closed year that is not archived yet is computed and added.
- Every build still reads all the sources. The archive covers what they no longer give.
- An archived year is published as it was archived, also when the sources give something else, for example after a source, repository or group is added. The build log says how many years differ; a rebuild computes them with what was added.
- A build that fails changes nothing in the archive.

Each entry records the version of the statistics and the inputs it was computed with: the accounts and aliases of the person, `exclude`, the rules and the time zone. When one of them is older or different, the log and the **Years** page say which years are affected. Only an incomplete year is rebuilt by itself.

## Incomplete years

When something that counts in the figures cannot be read, such as a repository that refuses the read or a limit that is reached, the build goes on and the years computed then are archived as incomplete. The build log and the **Years** page say which ones. A later build replaces an incomplete year as soon as it reads no fewer commits, pull requests and reviews than the archive holds. An empty repository, a disabled feature, and a notice about a name or an alias do not make a year incomplete.

## Rebuild a year

Run a build with `--rebuild-years all` or `--rebuild-years 2024,2025`, while the sources still exist. A year for which the sources now give fewer commits, pull requests or reviews than the archive holds is kept as it is; add `--force` to replace it.

## Delete a person

A person who is excluded, or who is no longer in `people` with `people_mode: list`, is neither published nor counted, but the archive keeps their years. The build log says how many people are in that case. Run one build with `--forget <identifier>` to delete their years. If the sources still hold activity of that person, add them to `exclude` first; otherwise a later build archives them again.

## In GitHub Actions

The archive is kept in the branch `wrapped-archive` of the repository that runs the workflow, never in the repository of the site. Copy [`deploy/github/wrapped-with-archive.yml`](https://github.com/didactika/git-wrapped/blob/main/deploy/github/wrapped-with-archive.yml) and use `archive: { dir: ../archive }`.

The workflow has two jobs:

| Job | Permission | What it does |
|---|---|---|
| `build` | `contents: read` | Brings the branch, builds the site and passes the archive on as an artifact that lasts one day. If the branch exists and cannot be read, it stops. |
| `keep-archive` | `contents: write` | Runs no code of git-wrapped. It accepts only the files of an archive and replaces the branch with a single commit, only if nothing else has changed it since the build read it. |

The Action takes `rebuild-years`, `force` and `forget` as inputs, and the workflow offers them when you run it by hand. It runs only from the default branch.

If a ruleset of the repository or of the organization forbids forced pushes, exclude the branch `wrapped-archive` from it.

## Self-hosted

Use `archive: { dir: /archive }`. Docker Compose and the Kubernetes manifests mount a private volume there; in Helm set `sync.archive.enabled=true`. Only the synchronisation mounts it. Back it up: after a source disappears it is the only copy.

## Who can read it

On an instance with `encrypt: true` every file is encrypted with the master key, one key for each person and year, and the file names say nothing. Whoever can read the branch or the volume obtains ciphertext only.

Without encryption the files are plain text. In GitHub Actions, when the repository is not private, a plain archive is accepted only if everything the instance reads is public, and it holds only the published years; otherwise the build stops.

A commit replaced by a forced push can remain reachable on GitHub by its SHA for some time. A deleted entry of an encrypted archive can then be opened only with the master key that wrote it. To make sure that nobody opens it, [change the master key](#change-the-master-key) and remove the previous one; to remove the old commits from GitHub as well, ask GitHub Support.

## Change the master key

A build with a different master key stops and overwrites nothing. To change the key:

1. Set `WRAPPED_MASTER_KEY` to the new key and `WRAPPED_MASTER_KEY_PREVIOUS` to the earlier one.
2. Run one build. It encrypts the whole archive with the new key.
3. Remove `WRAPPED_MASTER_KEY_PREVIOUS`.

Losing the master key means losing the archived years. Keep a copy of it in a secret manager.

## A broken archive

A file that is missing, altered or out of place stops the build, which names it. Restore the branch or the volume from a copy.
