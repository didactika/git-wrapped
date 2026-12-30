---
id: UC-001
name: signIn
title: Sign in
actor: Person
package: Access
requirement: RF-001
entryPoints: "#/login, ?code=&state=, #u=&k=, #/demo/person, #/demo/admin"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-001 Sign in

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/signIn/README.md) | [Design](../../../design/use-cases/signIn/README.md) | [Implementation](../../../implementation/use-cases/signIn/README.md) | [Tests](../../../implementation/use-cases/signIn/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Person |
| Package | Access |
| Goal | Identify the visitor and open the access that corresponds to them. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-001 |
| Domain entities | Session, Account, SignInProvider, PersonalKey |

## Context

Nobody sees a Wrapped without signing in. A person signs in with the provider of their account, with a personal link or, on a demo, with a role.

## Preconditions

- The site is published and `data/config.json` can be read.

## Postconditions

- Success: A session exists in the tab with its roles and the visitor is on the cover, in the administration area or at the address they asked for.
- Failure: No session is created, nothing is stored and the sign-in screen explains why.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Opens the site. | Shows the sign-in screen with the providers that are switched on and complete, the demo roles when it is a demo, and the personal link. |
| 2 | Chooses a provider. | Creates a random `state` (and a PKCE challenge where the provider offers it), keeps them in the session storage and sends the visitor to the provider. |
| 3 | Authorises the application at the provider. | Receives the one-time code and the `state` in the address, removes them from the address bar and checks that the `state` is the one it stored. |
| 4 | — | Exchanges the code for a token (GitHub and Bitbucket Cloud through the sign-in service; GitLab, Azure DevOps and Gitea with the PKCE verifier; an encrypted instance with Gitea exchanges through the service) and reads the profile. |
| 5 | — | Creates the session (at most eight hours) with the stable identifier of the account, drops and revokes the token when nothing else needs it, works out the roles and opens the cover, the administration area or the address the visitor asked for. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 2 | The visitor has a personal link. | Takes the file and the key from the link, downloads the encrypted file, decrypts it, creates a session of kind link and removes the key from the address bar. | Step 5 |
| A2 | 2 | The site is a demo and the visitor chooses a role. | Creates a demo session with exactly that role. | Step 5 |
| A3 | 3 | The visitor refuses the access. | Shows "Sign-in cancelled". | Step 1 |
| A4 | 3 | The `state` is missing or differs. | Shows "The sign-in could not be verified" and keeps nothing. | Step 1 |
| A5 | 4 | The exchange, the profile or the network fails, or the provider is not configured. | Shows the message of that failure: the provider did not complete the sign-in, the profile could not be read, no connection, or sign-in not available. | Step 1 |
| A6 | 5 | The instance is encrypted and the key service does not answer. | Signs the visitor out and shows "Your access could not be checked". | Step 1 |
| A7 | Any | The session reaches its end, or an address that needs a session is opened without one. | Ends the session with "Your session ended", or sends the visitor to the sign-in screen and returns them to that address afterwards. | Step 1 or 5 |
| A8 | 2 | The visitor is signed in and opens a personal link that is not valid. | Says that the link is not valid, removes it from the address bar and offers to continue with the open session or to sign out. | Step 5 or 1 |
| A9 | 1 | No provider is configured and the site is encrypted and not a demo. | Offers the personal link as the only way in. | A1 |
| A10 | 2 | The instance is encrypted without personal links and the address carries one. | Reads nothing with it, removes it from the address bar and says that personal links are turned off, or keeps the open session. | Step 1 or 5 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-011 | Each sign-in attempt carries a random `state` that is checked once when the provider returns; every provider except Bitbucket Cloud also uses a PKCE challenge. The one-time code never stays in the address bar. |
| RN-012 | A session lasts at most eight hours (or the life of the provider token if shorter), lives in the session storage of the tab; only a GitHub token is kept after the identity is confirmed, the personal key is a non-extractable key in IndexedDB, and signing out clears both and revokes the token where the provider allows it. |
| RN-013 | An account is an administrator when the key service says so or, on an instance without encryption, when its account is in `admins` (`login` for github.com, `host/login` for any other), matched by the published identifier of the account. Only the listed account administers, not the other accounts of the same person. On an encrypted instance with `admin_by_link`, a personal link also administers when the file it opens says so, which the build writes for a person with any account in `admins`. Demo visitors get exactly the role they chose. |
| RN-014 | Only providers that are switched on and complete are offered and published. GitHub and Bitbucket Cloud providers need the address of the sign-in service; GitLab and Azure DevOps providers must not have one; Gitea, Forgejo and Codeberg providers may have it. |
| RN-041 | A personal link that cannot be opened never replaces the session that is open, and the visitor is told that nothing was opened with it. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
