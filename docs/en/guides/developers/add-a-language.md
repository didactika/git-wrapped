---
title: "Add a language"
summary: "Add a language to the site, translate it and offer it to visitors."
order: 60
---


The site ships in English and Spanish and picks the language from the browser, with a selector to change it. Numbers, dates and plurals use `Intl`.

## Add a language

1. `git-wrapped i18n new fr` copies `en.json` to `fr.json` in `packages/web/src/locales`.
2. Translate the values. Keep the keys and the `{placeholders}`. Plural keys end in `_one` and `_other`.
3. Add `fr` to `languages` in your configuration and rebuild.

A language that is incomplete falls back to English one string at a time. The test suite fails if a language has keys that English does not, or lacks any that it has, so a language is never published half done.

## Names of your own rules

Custom badges and archetypes carry their own names per language (`name: { en: ..., fr: ... }`). If the language is missing, English is used, then the identifier.