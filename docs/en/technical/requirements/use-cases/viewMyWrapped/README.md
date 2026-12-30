---
id: UC-002
name: viewMyWrapped
title: View my Wrapped
actor: Person
package: Wrapped
requirement: RF-002
entryPoints: "#/home, #/wrapped/<year>?s=<n>"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-002 View my Wrapped

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/viewMyWrapped/README.md) | [Design](../../../design/use-cases/viewMyWrapped/README.md) | [Implementation](../../../implementation/use-cases/viewMyWrapped/README.md) | [Tests](../../../implementation/use-cases/viewMyWrapped/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Person |
| Package | Wrapped |
| Goal | See the cover of a year and play its story, opening the details of each screen. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-002 |
| Domain entities | Wrapped, Period, Statistics, Archetype, Badge |

## Context

After signing in, a person sees the figures of their year as a story, and can go back to earlier years.

## Preconditions

- The visitor has a session with the person role.

## Postconditions

- Success: The story of the chosen year plays and its details open; nothing changes in the data.
- Failure: The cover explains that there is no Wrapped, no access or an error, and offers the next step.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Arrives on the cover. | Loads the Wrapped of the account (the public file found through the index, or the encrypted file decrypted in the browser) and shows the greeting, the year selector when there are several years (buttons up to four, a list from five on), the banner and the year in numbers. Only the file of the year shown is loaded. |
| 2 | Chooses a year. | Shows the banner and the figures of that year. |
| 3 | Selects **Open my Wrapped**. | Opens the player with the screens that exist for that year and starts the music with the first gesture. |
| 4 | Moves through the story, pauses, goes full screen. | Advances by itself, follows the keys, taps and swipes, and changes the music with each screen. |
| 5 | Taps a day, a month, an hour, a language, a repository, a word, a person or a badge. | Pauses the story and opens a sheet with the detail and the next and previous items. |
| 6 | Selects the share button. | Saves the screen as an image 1080 pixels wide, or opens the sharing menu of the device. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | The account is not in the published data. | Shows "No Wrapped published for your account yet" and, with GitHub, offers **Update my data**. | End |
| A2 | 1 | The instance is encrypted and the account is not a member. | Shows "This account is not a member" and the administration area if the account is an administrator. | End |
| A3 | 1 | The file cannot be loaded or decrypted. | Shows "Your Wrapped could not be loaded". | End |
| A4 | 3 | The year has fewer than two screens. | Shows "There is not enough data yet" and does not offer the story. | Step 2 |
| A5 | 6 | The image cannot be made. | Shows a short message at the foot of the story. | Step 4 |
| A6 | 1 | The site publishes no year yet. | Greets the person and says when the next Wrapped opens; an administrator also gets the Years page and, on an encrypted instance, the preview of their own. | End |
| A7 | 1 | There are published years and the person has no activity in any. | Says so and, when known, which Wrapped comes next. | End |
| A8 | 2 | The person presses a card of the year in numbers. | Opens the detail of that figure; closing it returns to the card. | Step 2 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-003 | A screen of the story exists only when there is data for it. |
| RN-004 | A condition whose data is missing is ignored, never treated as false. An archetype whose metrics are all missing is ignored. |
| RN-005 | A person gets the archetype with the highest weighted score; a modifier is added when its condition holds. A badge with rarity `auto` takes its rarity from the share of people who earn it. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
