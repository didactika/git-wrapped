---
title: "Privacy and access"
summary: "Who sees what, the three layers of data, public and encrypted instances, and what is never published."
order: 40
---


## Signing in

The site opens on a sign-in screen. Nobody's Wrapped is shown without signing in, and the site never lists people. What you see depends on how you sign in:

| How you sign in | What you see |
|---|---|
| **Continue with GitHub** or **Continue with GitLab** | Your own Wrapped, and the administration area if your account is an administrator. |
| **Sign in with a personal link** | Your own Wrapped, from the link you were sent (encrypted instances). With `admin_by_link`, the link of an administrator also opens the administration area. |
| **Explore as…** (demo roles) | A demo role: a fictional person or the administration. On a demo site the organization is synthetic; with `demo_user: true` the administration shows the real activity of the team. You choose a role, not a person. |

Only the sign-in providers that are configured appear; they can also be Gitea, Forgejo, Codeberg, Bitbucket Cloud or Azure DevOps. The sign-in reads your public profile (`read:user` on GitHub, `read_user` on GitLab) to recognize you. A GitHub token stays in the browser tab (`sessionStorage`) while the session lasts; the token of any other provider is dropped as soon as you are recognised. The session expires after a few hours, and signing out deletes it, together with any stored key, and revokes the token where the provider allows it. Nothing is written to the address bar or to local storage.

## Three layers of data

| Layer | What it holds | Where it is computed | Where it ends up |
|---|---|---|---|
| Public | Contributions to public repositories, for every contributor | During the build | In the Pages artifact. Not in git. |
| Personal | Everything a person can read, including private repositories | In their browser, after **Update my data** | Nowhere. Memory only. |
| Internal | Several sources joined per person, optionally encrypted | During the build, in your own environment | Encrypted files, one key per person |

## Public instances

The public build reads only public repositories (`visibility: public`). After signing in, each person sees their own Wrapped. The site does not show a list of people or a ranking. The data files of a public instance are static files on the site; if they must not be readable by anyone, use an encrypted instance. To remove someone, add their login to `exclude`.

An instance without encryption that reads private repositories (`visibility: all`) publishes their names and commit messages in readable files. The build refuses that combination unless the configuration confirms it with `publish_private_data_unencrypted: true`.

## Update my data

On the person home, **Update my data** recomputes the Wrapped in the browser with the GitHub sign-in token. Nothing is sent to any other server and nothing is stored; the result stays in the tab until it is closed. The first sign-in only asks for `read:user`. **Include my private repositories** signs in again with the `repo` permission so private repositories are read too. Updating is available for GitHub accounts.

## Encrypted instances

With `encrypt: true` each person's data is encrypted with AES-GCM using a key derived from a master secret and their id. The site publishes only ciphertext, with file names that do not reveal who they belong to, and no people list. After signing in, a small key service returns the person's file name and key (see Authentication). A person can also open the file with the personal link `https://your-site/#u=<file>&k=<key>`: paste it in the window of **Sign in with a personal link**, or open it directly. The part after `#` is never sent to the server and is removed from the address bar once it is read.

An instance can turn personal links off with `personal_links: false`; people then enter only by signing in.

```sh
WRAPPED_MASTER_KEY=<43 characters in base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

`keys.json` holds the file, the key and the personal link of each person, and not the master secret. Distribute the links privately and never publish that file. If `WRAPPED_MASTER_KEY` is not set, a new random master key is generated on every build.

With `--keys-out` the build also writes `worker-accounts.json` next to `keys.json`: the accounts of each person and their key, for the key service described in [Sign-in](page:reference/sign-in-configuration). Never publish it.

## What is never published

Email addresses, and anything from private repositories on a public instance. Commit messages are not published as text: only the most frequent words and the title of each person's biggest commit appear.

## Sharing a screen

Every screen of the story has a share button. The image is drawn in the browser when the button is pressed, from what that screen shows, plus a small mark with the name of the site; nothing is uploaded. It can be shared through the share sheet of the device (which includes Instagram on a phone), downloaded as a PNG in story (9:16), post (4:5) or square (1:1) format, or copied. The shortcuts to Facebook, X, LinkedIn, WhatsApp, Telegram and email carry only the address of the site, without a fragment or a query, and, except for LinkedIn, a short text, so they never include personal data.
