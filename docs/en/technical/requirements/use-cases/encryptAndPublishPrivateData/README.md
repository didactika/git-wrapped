---
id: UC-011
name: encryptAndPublishPrivateData
title: Encrypt and publish private data
actor: Scheduler
package: Publication
requirement: RF-011
entryPoints: "git-wrapped build with encrypt: true and --keys-out"
includes: 
extends: collectAndBuildSite
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-011 Encrypt and publish private data

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/encryptAndPublishPrivateData/README.md) | [Design](../../../design/use-cases/encryptAndPublishPrivateData/README.md) | [Implementation](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md) | [Tests](../../../implementation/use-cases/encryptAndPublishPrivateData/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Scheduler |
| Package | Publication |
| Goal | Publish the Wrapped of each person as a file that only they can open, and produce the keys that deliver it. |
| Type | Secondary, essential |
| Level | Subfunction |
| Requirement | RF-011 |
| Domain entities | PersonalKey, Wrapped, Person, Configuration |

## Context

When the data must not be readable by anyone who can reach the site, each person gets an encrypted file with its own key, and the site lists nobody.

## Preconditions

- `encrypt: true` in the configuration.
- `WRAPPED_MASTER_KEY` of at least 256 bits in base64url, or none (a random one is created, which is not stored).

## Postconditions

- Success: The site holds only `.enc` files with names that do not reveal who they belong to and names no administrator; `keys.json` and `worker-accounts.json` exist outside the site and no key appears in the output.
- Failure: The build stops, naming the problem without showing any key.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | — | Reads the master secret from the environment (or from a file) and checks that it has at least 256 bits; without it, creates a random one. |
| 2 | — | For each person derives a 256-bit key with HKDF-SHA-256 from the master secret and the identifier, and names the file with a hash of the identifier and the master secret. |
| 3 | — | Encrypts the Wrapped file with AES-GCM and a new random 96-bit vector, bound to the file name, and writes it as `data/people/<file>.enc`. With `admin_by_link: true`, the content of the file of a person with an account in `admins` also carries the administrator role. Writes `data/admin/`: one file of the same size for each person (readable only by the key of an administrator, with the state of the credentials and a data key), and `site.enc` and `stats.enc`, encrypted with that data key, with the index, the summary, the configuration and the figures for the previews. An administrator without a Wrapped receives a file and a key of their own. |
| 4 | — | Does not write `index.json` or `summary.json`, and writes an empty list of administrators in `config.json`; warns when `admins` is set without `auth.key_proxy` and nobody administers with a personal link. With `admin_by_link: true`, names in the log the people whose link also administers. |
| 5 | — | With `--keys-out`, writes `keys.json` (file, key and personal link of each person) and, next to it, `worker-accounts.json` (account key to file, key, administrator flag and numeric identifier, or only the flag and the identifier for an administrator without a Wrapped; an account whose identifier is unknown or has changed is left out), both outside the site and readable only by their owner. The master secret is written to neither. |
| 6 | — | Searches the output for the master secret and the personal keys as well as for the other secrets. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | The master secret is not base64url or has fewer than 256 bits. | Stops saying what is wrong, without the value. | End |
| A2 | 5 | `--keys-out` lies inside the site folder. | Stops: the file would be published. | End |
| A3 | 5 | `--keys-out` is not given. | No keys file and no accounts file are written; with a random master secret the keys are lost. | Step 6 |
| A4 | 5 | A provider still fails to give the numeric identifier of an account without `id` after the retries, on an instance with `auth.key_proxy`. | Asks that server nothing more and stops naming the accounts; no accounts file is written. Without `auth.key_proxy` it does not wait for a usage limit, leaves them out, says so in one warning and continues. | End |
| A5 | 5 | The provider does not find a user name. | The account is left out of `worker-accounts.json` and the log names it. | Step 6 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-002 | The identifier of a person is used as a file name: letters, digits, dot, hyphen and underscore, at most 64 characters, not starting with a dot or a hyphen. A repeated identifier stops the build. |
| RN-009 | Encrypted data: the key of each person is derived with HKDF-SHA-256 from a master secret of at least 256 bits and the identifier of the person; each file uses AES-GCM with a new random 96-bit vector and is bound to its name; any failure shows the same message. |
| RN-010 | The keys file, the accounts file and the cache must lie outside the site folder, and the build fails when the finished site contains the value of a secret. |
| RN-039 | With `personal_links: false` no personal link is written, and keys and file names are derived apart from those of a site with links, so an earlier link opens nothing of the new publication. It is refused on an encrypted instance without a visible sign-in provider and a key service, and together with `admin_by_link`. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
