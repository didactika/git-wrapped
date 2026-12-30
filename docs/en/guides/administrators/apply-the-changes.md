---
title: "Apply the changes"
summary: "Review everything you changed in one page, with a readable comparison and a validation, undo and redo, and apply it by copying it, downloading it or opening a pull request."
order: 50
---

On an instance without a [settings store](page:guides/administrators/save-changes), pages of the administration area do not save: they add to one common list of pending changes. The button at the top right shows how many **pending changes** there are and opens the page that gathers them. The changes are kept while the tab stays open. **Undo** and **Redo** (also Ctrl+Z and Ctrl+Y outside a text field) step through it, and typing in a field counts as one step.

<Screenshot src="asset:en/admin-changes.webp" alt="The pending changes page with the list of changes, the comparison of the configuration file with added lines marked, the validation and the ways to apply" caption="The pending changes: the list, the comparison and the ways to apply them." url="#/admin/changes" />

## What the page shows

- **The list of changes**, each one linked to its page, with a button to take it out.
- **What changes in the file**: the lines added and removed in the configuration file (and in the rules file when there are rule changes). When the file of the repository could be read, the comparison is against it; when it does not exist yet, the changes create it; when it could not be read, only what you change is shown.
- **Validation** with the same schema the command line uses. Errors say the field and link to the page that edits it; the options to apply are disabled until they are fixed.

## Ways to apply

| Way | How | When |
|---|---|---|
| Copy | **Copy** | Any account, any provider |
| Download | **Download** saves the file | Any account, any provider |
| Pull request | **Open a pull request** | Signed in with GitHub, on an instance that knows its repository and can read its configuration file |

## The pull request

After a confirmation, the page creates a branch, reads the files again from the repository, applies the changes to them (the comments and the rest of each file are kept) and opens one pull request with all the files. Nothing is merged. The first time the button reads **Allow GitHub access to open a pull request**: GitHub asks you to approve the permission and you return to the page. With a GitHub App sign-in the permissions are those of the installation.

When it ends, "Pull request opened" offers **View on GitHub** and **Empty the changes**. If it fails it says why:

| Reason | Meaning |
|---|---|
| Unauthorized | Sign in again. |
| Forbidden | Your account cannot write to the repository. |
| Not found | The repository or the file does not exist, or your account cannot see it. |
| Already exists | A branch with that name exists. Try again. |
| Invalid | The file has YAML errors. |
| No changes | The changes leave the files as they are. |
| Network | GitHub did not answer. |

**Discard all** removes every change after a confirmation and can be undone. In the demo nothing is saved: the page compares with an example file and offers copy and download.

After the pull request is merged, publish the site again with [Sync the site](page:guides/administrators/sync-the-site).
