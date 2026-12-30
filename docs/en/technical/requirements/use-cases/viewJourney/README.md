---
id: UC-003
name: viewJourney
title: View my journey
actor: Person
package: Wrapped
requirement: RF-003
entryPoints: "#/journey"
includes: 
extends: 
status: reviewed
origin: code
sourceOfTruth: code
---

# UC-003 View my journey

| Overview | Requirements | Analysis | Design | Implementation | Tests |
| --- | --- | --- | --- | --- | --- |
| [Use cases](../../use-case-overview.svg) | **Requirements** | [Analysis](../../../analysis/use-cases/viewJourney/README.md) | [Design](../../../design/use-cases/viewJourney/README.md) | [Implementation](../../../implementation/use-cases/viewJourney/README.md) | [Tests](../../../implementation/use-cases/viewJourney/README.md#tests) |

## Use-case information

| Field | Value |
| --- | --- |
| Actor | Person |
| Package | Wrapped |
| Goal | See every year on a timeline, the trends between years, two years side by side and the details in a panel. |
| Type | Primary, essential |
| Level | User goal |
| Requirement | RF-003 |
| Domain entities | Wrapped, Period, Statistics |

## Context

A person with several years of data wants to see how their work changed, not only one year.

## Preconditions

- The Wrapped of the account is loaded and has at least one year.

## Postconditions

- Success: The charts and the comparison show the figures of the chosen years; nothing changes in the data.
- Failure: A page explains that there are no years to show and goes back to the cover.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Selects **Explore my statistics**. | Summarises each period of the Wrapped and shows the timeline with one card per year, newest first. |
| 2 | Chooses the years (the five latest at first) and the measure in the **Trends** tab. | Draws the year, month, language, hour, weekday, collaboration and repository charts for the chosen years. |
| 3 | Selects a bar. | Opens a panel with the figures of that year or month and arrows to the previous and next item. |
| 4 | Opens the **Compare years** tab and chooses two years. | Shows a table with each figure of both years and its change, and the hours and languages of each. |
| 5 | Selects **Open the Wrapped** of a year. | Opens the story of that year. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | The Wrapped has no years. | Shows "No years to show yet" and a button to go back. | End |
| A2 | 4 | There is only one year. | The **Compare years** tab is not offered: comparing needs at least two. | Step 2 |
| A3 | 2 | The sources report no reviews. | The collaboration chart is left out. | Step 3 |

## Business rules

| ID | Rule |
| --- | --- |
| RN-006 | With a calendar-year period and `history: all`, one Wrapped is built for each year with activity. A person with no commits, pull requests or reviews gets no file. |

## Specification

Behaviour source of truth: [specification.puml](./specification.puml)

![Specification](./specification.svg)

## Wireframes

![Wireframes](./wireframes.svg)
