---
title: "Addresses"
summary: "The addresses (the part after #) of every screen of the site, and which role opens each one."
order: 60
---

The site is a single page. Its screens are chosen by the part of the address after `#`. An address that needs a session leads to the sign-in screen and, after you sign in, returns you to it.

| Address | Screen | Who |
|---|---|---|
| `#/login` | Sign-in | Anyone |
| `#/home` | Your cover | Members |
| `#/wrapped/<year>` | The story of that year. Without a year, the current one. | Members |
| `#/wrapped/<year>?s=<n>` | The story of that year, starting at screen `n` (counting from 0) | Members |
| `#/journey` | Your journey: timeline, trends and comparison | Members |
| `#/admin` | Administration, Dashboard | Administrators |
| `#/admin/people` | Administration, People | Administrators |
| `#/admin/people/<id>` | The panel of one person; `#/admin/people/new` opens the assistant to add a person | Administrators |
| `#/admin/data` | Administration, Data selection | Administrators |
| `#/admin/years` | Administration, Years | Administrators |
| `#/admin/settings` | Administration, Settings and screens | Administrators |
| `#/admin/studio` | Administration, Badges and archetypes; `#/admin/studio/new` and `#/admin/studio/new-archetype` open the editor | Administrators |
| `#/admin/signin` | Administration, Sign-in; `#/admin/signin/new` opens the assistant to add a provider | Administrators |
| `#/admin/sync` | Administration, Sync | Administrators |
| `#/admin/changes` | Administration, Pending changes | Administrators |
| `#u=<file>&k=<key>` | A personal link: opens that person's Wrapped | Whoever holds the link |
| `#/demo/person`, `#/demo/admin` | Enter as a demo role (only on sites that offer the demo) | Anyone |
| `#/demo/person/<screen>`, `#/demo/admin/<page>` | The demo role, going straight to a screen, for example `#/demo/admin/sync` or `#/demo/person/wrapped/2026` | Anyone |

Any other address leads to the start. Without the person role (for instance an administrator who is not a member of an encrypted instance) the person screens lead to the administration area, and a member who is not an administrator and opens an administration address returns to the cover.

The part after `#` is never sent to the server. The one-time code of a sign-in comes back in the query string of the page and is removed from the address bar as soon as it is read.
