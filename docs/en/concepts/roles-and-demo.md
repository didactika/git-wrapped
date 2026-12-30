---
title: "Roles and demo"
summary: "The two roles of the site, how an account becomes an administrator, and how a demo differs from a real instance."
order: 30
---

## Roles

| Role | What it opens | How an account gets it |
|---|---|---|
| Person | Your cover, your story, your journey and **Update my data**. | Any account that is a member of the instance. |
| Administration | The administration area: dashboard, people, data selection, years, settings and screens, badges and archetypes, sign-in, sync and pending changes. | The login is in `admins` of the configuration (instances without encryption), or the key service says so. With `admin_by_link`, the personal link of an administrator also gives it. |

An account can have both. Then a switch at the top, **Administration** and **My Wrapped**, moves between the two without signing in again, and the browser remembers the last one you chose: an administrator who also has a Wrapped lands on the dashboard unless the last choice was **My Wrapped**. The dashboard shows a card with the Wrapped of that administrator. On an encrypted instance, an administrator whose account is not a member of the data goes straight to the administration area.

`admins` lists the logins: `login` for a GitHub account and `host/login` for an account of any other platform. Each entry is one account: the other accounts of the same person do not receive the role unless they are listed too. On an instance without encryption the list is public, because user names on GitHub and GitLab are public. An encrypted instance does not publish the list and only the key service gives the role, unless `admin_by_link` is on: then the encrypted file of an administrator carries it too (see [Administer with a personal link](page:guides/administrators/configure-sign-in)).

A member who is not an administrator never sees the administration area: its addresses lead back to the cover. An account that is neither a member nor an administrator sees "This account has no access here" and can sign out.

## Demo and real instances

| | Demo | Real instance |
|---|---|---|
| Sign-in screen | **Explore as a person** and **Explore as admin**, next to the providers if any | The configured providers and, on encrypted instances, the personal link |
| Who you are | A role: the fictional person "Demo Persona", or the demo administrator, who also has the Wrapped of the demo person and can switch between both sides | Your own account |
| Data | Fictional for the person; the administration area shows the synthetic organization or the public contributors of the demo | The real contributions |
| Saving | What you save stays in your browser tab and is sent nowhere. On a site built with `git-wrapped demo` a banner at the top says so. | Changes are saved in the [settings store](page:guides/administrators/save-changes) when there is one, and otherwise produced as YAML or a pull request |
| **Update my data** | Needs a GitHub sign-in, so it does not apply | Available for GitHub accounts |
| **Sync now** | Explains that nothing is published from the demo | Starts the publication workflow |

A real instance can also include the fictional person next to the real data with `demo_user: true`, so that people can see an example.

The demo roles open with addresses too: `#/demo/person` and `#/demo/admin`, and `#/demo/admin/sync` goes straight to a page. See [Addresses](page:reference/addresses).
