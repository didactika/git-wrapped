---
title: "Published files"
summary: "The files a build writes, what each holds, which are public and which must never be published."
order: 70
---

## The site

| File | What it holds |
|---|---|
| `index.html` and the compiled application | The static site, with its content security policy in a `<meta>` tag |
| `manifest.webmanifest` | The manifest of the app: name, language, icons and the two shortcuts. Every address in it is relative. |
| `sw.js` | The service worker. It lists the static files to keep on the device and carries a version derived from their content. |
| `offline.html`, `offline.css`, `offline.js` | The page the browser shows when a page is requested without a connection and nothing is stored |
| `_headers` | The HTTP headers a `<meta>` tag cannot express, for hosts that apply the file |
| `modules.js`, `modules.css` | Only with `modules`: the compiled modules |
| `CNAME` | Only when `domain` is set (custom domain on GitHub Pages) |
| `.nojekyll` | Tells GitHub Pages not to process the folder |

## `data/`

| File | When | What it holds |
|---|---|---|
| `data/config.json` | Always | Title, languages, time zone, period, the day of the change of year when it is not the default, publication day, whether it is encrypted or a demo, when it was generated, how many people it has, the sign-in providers, the administrators (an empty list on an encrypted instance) and the identifiers of their accounts, and the repository and workflow that the Sync tab starts, the kind of deployment and, with `years`, the rule that says which years are published. No secret. |
| `data/credentials.json` | Without encryption, when a source asks for a credential | For each source: its platform and name, the names of its credential variables, the state of each one and the expiry date when known. No value. |
| `data/admin/<file>.enc` | Encrypted instances with `admins` | One file for each person, all of the same size. The one of an administrator, encrypted with that person's key, holds the state of the credentials and the key of the two files below; the others are filler that no key opens, so the list of files does not say who administers. |
| `data/admin/site.enc` | Encrypted instances with `admins` | For the administration only: the index, the summary and the text of the configuration and rules files. Encrypted with the key that only the file of an administrator holds. A file that seems to hold a credential is left out. |
| `data/admin/stats.enc` | Encrypted instances with `admins` | For the administration only: the figures of up to 60 people, for the previews of screens and badges. Encrypted with the same key. |
| `data/people/<id>.json` | Public instances | The light file of one person: `v`, `id`, `name`, `login`, `current` (the key of the current period), `years` (for each published one, its dates, its file and a summary of its figures, where the calendar is written as the commits of each day counted from the start of the period), `next` (the next year that opens by itself) and `totals`, which cover only the published years and name them in `over`. |
| `data/people/<id>/<year>.json` | Public instances | The Wrapped of that person for one year. The browser loads it from the light file. |
| `data/people/<file>.enc` | Encrypted instances | The same two kinds of file, encrypted with the key of the person and bound to the file name. Each year has a name of its own that reveals neither the person nor the year; the light file lists them, together with the preview of the hidden years of an administrator. |
| `data/index.json` | Public instances | For each person: id, name, accounts (with their numeric identifier, `uid`), commits and years. The site uses it only to find the file of the signed-in account. |
| `data/summary.json` | Public instances | For each person: status, first and last activity, pull requests, reviews and, by project and month, commits and lines. It feeds the administration dashboard and the list of people. |

An encrypted instance publishes neither `index.json` nor `summary.json`.

## Files that are never published

| File | Holds |
|---|---|
| `keys.json` (`--keys-out`) | The file, key and personal link of each person |
| `worker-accounts.json` (next to it) | The accounts and keys of the sign-in service |
| `worker-secrets.json` (next to it) | The same accounts, split into the secrets of a Cloudflare Worker |
| The cache (`--cache`) | The collected data |

The build stops if one of them lies inside the output folder, and searches the finished site for the values of secrets before it ends.

## What a Wrapped file contains

For each period: the person, the generation date, the period, the time zone, the statistics, the archetype and badges, the list of screens that exist, the commits of each year and the sources. Commit messages are not published as text: only the most frequent words and the title of the biggest commit appear. Email addresses are never published.
