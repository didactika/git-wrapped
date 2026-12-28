---
title: "Apply the changes"
summary: "Copy or download the YAML that the administration tabs produce, or open a pull request with your own GitHub session."
order: 50
---

The tabs that edit the configuration (**Data selection**, **Badges and archetypes** and **Sign-in**) end in the same panel: **Changes for** the configuration file, with the YAML to apply. It contains only the keys that the tab changes.

There are three ways to apply it.

| Way | How | When |
|---|---|---|
| Copy | **Copy**, then paste into `config/wrapped.yml` | Any account, any provider |
| Download | **Download** saves `wrapped-changes.yml` | Any account, any provider |
| Pull request | **Open a pull request** | Signed in with GitHub, on an instance that knows its repository |

## The pull request

With your own GitHub session the page creates a branch, merges the changes into the configuration file of the repository named by `repository` and opens a pull request. The comments and the rest of the file are kept as they were. Nothing is merged without your review.

The first time, the button reads **Allow GitHub access to open a pull request**: GitHub asks you to approve the permission and you return to the same tab. With a GitHub App sign-in the permissions are those of the installation.

When it ends, the panel shows "Pull request opened" with a **View on GitHub** link. If it fails, it says why:

| Reason | Meaning |
|---|---|
| Unauthorized | Sign in again. |
| Forbidden | Your account cannot write to the repository. |
| Not found | The repository or the file does not exist, or your account cannot see it. |
| Already exists | A branch with that name exists. Try again. |
| Invalid | The configuration file has YAML errors. |
| Network | GitHub did not answer. |

The panel is disabled while a field has an error. In the demo nothing is saved: copy or download the YAML to try it.

After the pull request is merged, publish the site again with [Sync the site](page:guides/administrators/sync-the-site).
