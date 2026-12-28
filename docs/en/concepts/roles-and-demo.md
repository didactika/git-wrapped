---
title: "Roles and demo"
summary: "The two roles of the site, how an account becomes an administrator, and how a demo differs from a real instance."
order: 30
---

## Roles

| Role | What it opens | How an account gets it |
|---|---|---|
| Person | Your cover, your story, your journey and **Update my data**. | Any account that is a member of the instance. |
| Administration | The administration area: overview, data selection, badge studio, sign-in and sync. | The login is in `admins` of the configuration, or the key service says so. |

An account can have both. Then a switch at the top, **My Wrapped** and **Administration**, moves between the two. On an encrypted instance, an administrator whose account is not a member of the data goes straight to the administration area.

`admins` lists the logins: `login` for a GitHub account and `host/login` for a GitLab account. On an encrypted instance the role is also part of each entry the key service holds. The list is public, because user names on GitHub and GitLab are public.

An account that is neither a member nor an administrator sees "This account has no access here" and can sign out.

## Demo and real instances

| | Demo | Real instance |
|---|---|---|
| Sign-in screen | **Enter as a person (demo)** and **Enter as administration (demo)**, next to the providers if any | The configured providers and, on encrypted instances, the personal link |
| Who you are | A role: the fictional person "Demo Persona", or the demo administrator | Your own account |
| Data | Fictional for the person; the administration area shows the synthetic organization or the public contributors of the demo | The real contributions |
| Saving | Nothing is saved. On a site built with `git-wrapped demo` a banner at the top says so. | Changes are produced as YAML, a pull request or a workflow run |
| **Update my data** | Needs a GitHub sign-in, so it does not apply | Available for GitHub accounts |
| **Sync now** | Explains that nothing is published from the demo | Starts the publication workflow |

A real instance can also include the fictional person next to the real data with `demo_user: true`, so that people can see an example.

The demo roles open with addresses too: `#/demo/person` and `#/demo/admin`, and `#/demo/admin/sync` goes straight to a tab. See [Addresses](page:reference/addresses).
