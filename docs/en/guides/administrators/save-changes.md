---
title: "Save from the administration"
summary: "On an instance with a settings store the administration saves by itself, keeps a history and restores earlier settings."
order: 49
---

An instance can keep what its administrators edit in a **settings store**, a private repository apart from the repository of the site (see [Settings store](page:guides/developers/settings-store)). With a store there is nothing to apply: the administration saves each change by itself. Without one, changes are gathered and applied as described in [Apply the changes](page:guides/administrators/apply-the-changes).

## Who can save

Sign in with your GitHub or GitLab account and be an administrator. With any other sign-in, including a personal link, the administration is **read only**.

## Saving

A change is saved a moment after you make it. The mark at the top of the administration shows where it stands and opens the history.

| Mark | Meaning |
|---|---|
| Saving… | The change is on its way. |
| Saved | The change is in the store. |
| Not saved | Something stopped it. A message on the page says what and offers what can be done. |
| Read only | This session cannot save. |

If you leave the page while something is not saved, the browser asks for confirmation.

| Message | What to do |
|---|---|
| Correct this to save | Fix the fields that are named. Nothing is saved until the whole configuration is valid. |
| This changes who can see what | Confirm a change of administrators, or of the accounts of a person. |
| Sign in again to save this | Such a change needs a sign-in of the last ten minutes. Sign in again; your changes are kept. |
| Changed elsewhere | Someone else, or another tab, saved while you were editing. Save your changes too, or discard them. |
| These changes cannot be saved | At least one administrator who can sign in must remain, and the result must be a valid configuration. |
| Your changes are not saved | The sign-in service could not write them. They stay on the page; select **Try again**. |

What is saved reaches the site with its next publication. The title, the languages and the seconds on each screen are shown to people who are signed in before that.

## What is saved, and what stays in the repository

The store holds the site name, languages, time zone, period, generation day, published years, pace of the story, history, people and their accounts, exclusions, administrators, which repositories of each source are read, the notices switch, and badges, archetypes and modifiers.

Sources, credentials, the sign-in providers, encryption and the domain are changed only in the configuration file of the repository; the administration shows them and says so.

## History and restore

**History** lists what has been saved, newest first, with who saved it. **Restore** saves the content of an earlier entry again as the newest one; nothing is deleted. Restoring asks for the same confirmation and recent sign-in as any change of who can see what.

On a demonstration site what you save stays in the browser tab and is sent nowhere.
