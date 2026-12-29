---
id: UC-012
name: deliverPersonalKey
title: Deliver my personal key
actor: Person
package: Access
requirement: RF-013
entryPoints: "POST /key (sign-in service)"
includes: 
extends: signIn
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-012 Deliver my personal key

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/deliverPersonalKey/README.md) | [Design](../../../design/use-cases/deliverPersonalKey/README.md) | [Implementation](../../../implementation/use-cases/deliverPersonalKey/README.md) | [Tests](../../../implementation/use-cases/deliverPersonalKey/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Person |
| Package | Access |
| Goal | Give a signed-in person the file and the key of their encrypted Wrapped, and nobody else's. |
| Type | Secondary, essential |
| Level | Subfunction |
| Requirement | RF-013 |
| Domain entities | PersonalKey, Session, Account |

## Context

On an encrypted instance the site cannot show anything without a key. The sign-in service holds the keys of every account and hands each one only to its owner.

## Preconditions

- The instance is encrypted and `auth.key_proxy` is set.
- The session comes from a sign-in provider and the service holds `ACCOUNTS`.

## Postconditions

- Success: The browser holds the file and the key (and the administrator flag), and the encrypted file is downloaded and decrypted in the browser.
- Failure: Nothing is delivered; the person sees that the account is not a member, or that the access could not be checked.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | — | After the sign-in, asks the service `POST /key` with the token of the provider in the `Authorization` header the provider (and its host, when it has one) and, for Gitea, Forgejo, Codeberg and Bitbucket Cloud, the signature received at the exchange in the body. |
| 2 | — | The service checks the origin, the rate limit and the size of the body, and reads `ACCOUNTS`, or its parts when `ACCOUNTS_PARTS` is set. |
| 3 | — | Asks the provider who owns the token: GitHub, accepting only tokens issued to its own App; GitLab, only for the hosts it allows and only tokens issued to the application configured for the host; Azure DevOps, only tokens issued to its application in an allowed directory; Gitea, Forgejo, Codeberg and Bitbucket Cloud, only tokens with the signature of an exchange made by the service. |
| 4 | — | Looks the account up (`github:<login>` or `<platform>:<host>:<login>`, in lower case; Forgejo and Codeberg count as Gitea; Bitbucket Cloud uses the `account_id` as login and Azure DevOps uses `azure-devops:<tid>:<oid>`); on GitHub, GitLab and the Gitea family also requires the numeric identifier of the account to match; and answers `{ file, key, admin }`, or `{ admin: true }` for an administrator without a Wrapped. |
| 5 | — | For an administrator without a Wrapped, keeps only the role and opens the administration area. Otherwise checks that the file name is safe, keeps the key as a non-extractable key in IndexedDB and the rest of the access in the session, downloads `data/people/<file>.enc` and decrypts it with the key and the file name. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 4 | The account is not in `ACCOUNTS`, or its identifier differs or is missing. | Answers 404 without revealing other entries; the site shows "This account is not a member". | End |
| A2 | 3 | The token is missing, rejected or from another application. | Answers 401 without calling the provider when the header is badly formed. | End |
| A3 | 2 | The origin is not allowed. | Answers 403 before anything else. | End |
| A4 | 2 | Too many requests from one address. | Answers 429 with `Retry-After`. | End |
| A5 | 2 | `ACCOUNTS`, or one of its declared parts, is missing or corrupt, or the GitHub App credentials are missing. | Answers 501 and leaks nothing. | End |
| A6 | 3 | The provider is unreachable or answers something unexpected, or the GitLab host is not allowed. | Answers 502 or 400; the site shows "Your access could not be checked". | End |

## Business rules

| ID | Rule |
| --- | --- |
| RN-009 | Encrypted data: the key of each person is derived with HKDF-SHA-256 from a master secret of at least 256 bits and the identifier of the person; each file uses AES-GCM with a new random 96-bit vector and is bound to its name; any failure shows the same message. |
| RN-015 | The key service delivers a file and a key only to the account that the provider says owns the token, only to allowed origins, with a rate limit per address, and only for tokens issued to the configured application. A person is never identified by a value that they can edit freely, such as a nickname or an e-mail address. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
